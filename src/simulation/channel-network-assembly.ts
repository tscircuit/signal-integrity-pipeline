import { cju } from "@tscircuit/circuit-json-util"
import { BaseSolver } from "@tscircuit/solver-utils"
import type { GraphicsObject } from "graphics-debug"
import {
  type CopperPoint,
  cloneCircuitJson,
  findPadContactWire,
  getSourcePortConnectivityMapFromCircuitJson,
  getWirePoint,
  type RouteStripRow,
  routeBoardDrawing,
  routeDisplayItems,
  routeFailure,
  routeLengths,
  routeStrip,
  routeTones,
  routeUnrolled,
  routeVia,
  routeView,
  sourceNetMembers,
  type TraceWire,
  withRouteDrawing,
} from "../board"
import { type Artifact, rootScope, sha256, snapshot } from "../kernel"
import type { Deck, Experiment } from "../model"
import { branchSaves } from "./branch-saves"
import { createRouteEndpoint } from "./create-route-endpoint"
import { planeDiffusion } from "./energy/plane-diffusion"
import { finite } from "./finite"
import { lowestStimulusFrequencyHz } from "./lowest-stimulus-frequency-hz"
import { dieNodes } from "./netlist/die-nodes"
import { dieRailProbes } from "./netlist/die-rail-probes"
import { namespaceSpice } from "./netlist/namespace-spice"
import { probesAtReceiverDie } from "./netlist/probes-at-receiver-die"
import { spiceWords } from "./netlist/spice-words"
import { offsetPoint } from "./offset-point"
import { type RouteContactKey, routeContactKey } from "./route-contact-key"
import type { RouteLadder } from "./route-ladder"
import { routeLadderSteps } from "./route-ladder-steps"
import { routeOblique } from "./route-oblique"
import { routeTransitions } from "./route-transitions"
import { routedControl } from "./routed-control"
import { routedNode } from "./routed-node"
import { routedRequest } from "./routed-request"
import { spiceSubcircuitHeader } from "./spice-header"
import { findClosestWirePoints } from "./wire-proximity"

/** Small series resistance joins aliases without creating an ideal-voltage loop (ohms). */
const JOIN_RESISTANCE = "1e-6"

/** Weak DC anchor for otherwise floating neighbouring copper (ohms). */
const BIAS_RESISTANCE = "1e9"

/** Original routed deck tolerances, also used by direct assembly without a plan. */
export const standardSpiceOptions = {
  reltol: 1e-4,
  abstol: 1e-9,
  vntol: 1e-6,
} as const

/** Restrict Gear integration to second order. */
const GEAR_MAX_ORDER = 2

/** Relative pivot threshold used by ngspice during sparse elimination. */
const PIVOT_TOLERANCE = "0.1"

/** Omit coupling bands below 1% so weak interactions do not crowd the drawing. */
const MINIMUM_DRAWN_COUPLING = 0.01

/** Physical node identity, coupled ladders, corrections and the single deck assembly. */
export class ChannelNetworkAssemblySolver extends BaseSolver {
  override MAX_ITERATIONS = Infinity
  private steps?: Generator<void, Deck>
  private output?: Experiment
  private artifacts: readonly Artifact[] = []
  private ladder?: RouteLadder
  private obliqueRecords: ReturnType<typeof routeOblique>["records"] = []
  /** Completed geometry, fields and the channel netlist are immutable input snapshots. */
  constructor(private readonly input: Experiment) {
    super()
  }
  /** Build one route run; the last step assembles the coupled energies and deck. */
  override _step(): void {
    this.steps ??= this.build()
    const result = this.steps.next()
    this.stats = {
      routeRuns: this.iterations,
      cells: this.ladder?.cells ?? 0,
      maximumCellDelaySeconds: this.ladder?.maximumDelaySeconds ?? 0,
    }
    if (!result.done) return
    this.output = Object.freeze({ ...this.input, deck: result.value })
    this.solved = true
  }
  /** Preserve the original compiler's exact node and SPICE ordering. */
  private *build(): Generator<void, Deck> {
    const {
      id,
      copper: geometry,
      scope,
      rlgc: extracted,
      netlist: channelNetlist,
      timing,
      controls,
      receiverPaths,
    } = this.input
    if (!geometry) throw new Error(`Experiment ${id} is missing copper`)
    if (!extracted) throw new Error(`Experiment ${id} is missing rlgc`)
    if (!channelNetlist) throw new Error(`Experiment ${id} is missing netlist`)
    const {
      fastestEdgeSeconds,
      durationSeconds,
      maxStepSeconds: stepSeconds,
      refinement,
      panels,
      cellsPerRise,
    } = timing
    if (durationSeconds === undefined)
      throw new Error(`Experiment ${id} is missing timing.durationSeconds`)
    if (stepSeconds === undefined)
      throw new Error(`Experiment ${id} is missing timing.maxStepSeconds`)
    const { models } = channelNetlist
    const { materials } = extracted
    let probes = [...channelNetlist.probes]
    const circuit = cloneCircuitJson(this.input.circuitJson)
    const db = cju(circuit)
    const ports = db.pcb_port.list()
    const aliases: string[] = []
    const known = new Map<RouteContactKey, string>()
    for (const port of ports) {
      for (const layer of port.layers) {
        const point: CopperPoint = [port.x, port.y]
        if (
          !findPadContactWire({
            geometry,
            pcbPortId: port.pcb_port_id,
            layer,
            point,
          })
        )
          continue
        const id = routeContactKey({ layer, point })
        const portNode = routedNode({
          nodeMap: channelNetlist.nodeMap,
          id: port.source_port_id,
        })
        const previous = known.get(id)
        if (previous && previous !== portNode) {
          aliases.push(
            `RALIAS${aliases.length} ${previous} ${portNode} ${JOIN_RESISTANCE}`,
          )
          continue
        }
        known.set(id, portNode)
      }
    }
    const endpoint = createRouteEndpoint({ scope, known })
    for (const wire of geometry.wires) {
      for (const join of wire.joins ?? []) {
        const from = endpoint({ wire, point: join.fromPoint })
        const to = endpoint({ wire, point: join.toPoint })
        if (from !== to)
          aliases.push(
            `RJOIN${aliases.length} ${from} ${to} ${JOIN_RESISTANCE}`,
          )
      }
    }
    // Refined runs and independent square sources always use the wide loss fit.
    const hasSquareWave = db.simulation_voltage_source
      .list()
      .some((source) => !source.is_dc_source && source.wave_shape === "square")
    let lowestFrequency = 0
    if (!hasSquareWave && refinement === 1)
      lowestFrequency = lowestStimulusFrequencyHz(controls[id]?.stimuli ?? [])
    let planeDiffusionSeconds: number | undefined
    let sectionPlaneTimes: (number | undefined)[] | undefined
    if (refinement > 1) {
      const sections = extracted.solvedWireSections
      planeDiffusionSeconds = planeDiffusion({ geometry, sections })
      if (!planeDiffusionSeconds)
        sectionPlaneTimes = sections.map((section) =>
          planeDiffusion({ geometry, sections: [section] }),
        )
    }
    const steps = routeLadderSteps({
      sectionPlaneTimes,
      planeDiffusionSeconds,
      extracted,
      endpoint,
      riseSeconds: fastestEdgeSeconds,
      lowestStimulusFrequencyHz: lowestFrequency,
      refinement,
      cellsPerRise,
    })
    let result = steps.next()
    while (!result.done) {
      this.ladder = result.value
      yield
      result = steps.next()
    }
    const ladder = result.value
    this.ladder = ladder
    const oblique = routeOblique({
      geometry,
      extracted,
      ladder,
      scope,
      materials,
      panels,
    })
    const transitions = routeTransitions({
      refinement,
      circuit,
      scope,
      geometry,
      endpoint,
      groundPort: channelNetlist.groundSourcePortId,
    })
    const options = db.simulation_experiment.get(id)?.spice_options
    const reltol = finite({
      input: options?.reltol ?? standardSpiceOptions.reltol,
      label: "reltol",
      positive: true,
    })
    const abstol = finite({
      input:
        timing.currentToleranceA ??
        options?.abstol ??
        standardSpiceOptions.abstol,
      label: "abstol",
      positive: true,
    })
    const vntol = finite({
      input: options?.vntol ?? standardSpiceOptions.vntol,
      label: "vntol",
      positive: true,
    })
    const convergence = `klu reltol=${reltol.toExponential()} abstol=${abstol} vntol=${vntol.toExponential()}`
    const integration = `method=gear maxord=${GEAR_MAX_ORDER} pivrel=${PIVOT_TOLERANCE}`
    const stackupLabel = `Circuit JSON pcb_stackup (${geometry.stackup.copperLayers.length} copper layers)`
    const lines = [
      `Routed quasi-TEM coupled 2D extraction; ${stackupLabel}`,
      `.options ${convergence} ${integration}`,
      ...channelNetlist.electricalLines,
    ]
    const saved: string[] = []
    for (const [i, model] of models.entries()) {
      const namespaced = namespaceSpice({
        source: model.source,
        prefix: `I${i}`,
      })
      const header = spiceSubcircuitHeader(model.source)!
      const nodes = spiceWords(header[1]).map((terminal) => {
        return routedNode({
          nodeMap: channelNetlist.nodeMap,
          id: model.spicePinMapping[terminal],
        })
      })
      saved.push(
        ...branchSaves({
          source: namespaced.source,
          instance: `XIBIS${i}`,
          wrapper: namespaced.wrapper,
        }),
      )
      lines.push(
        namespaced.source,
        `XIBIS${i} ${nodes.join(" ")} ${namespaced.wrapper}`,
      )
    }
    for (const collection of [
      aliases,
      ladder.lines,
      oblique.lines,
      transitions.lines,
    ]) {
      for (const line of collection) lines.push(line)
    }
    const routeNodes = [...ladder.wireNodes.values()].flatMap((records) =>
      records.map((record) => record.node),
    )
    const modelNodes = models.flatMap((model) => {
      return Object.values(model.spicePinMapping).map((port) =>
        routedNode({ nodeMap: channelNetlist.nodeMap, id: port }),
      )
    })
    const biasNodes = [...new Set([...routeNodes, ...modelNodes])].filter(
      (node) => node !== "0",
    )
    for (const [i, node] of biasNodes.entries())
      lines.push(`RBIAS${i} ${node} 0 ${BIAS_RESISTANCE}`)
    for (const probe of probes.filter((probe) => probe.referenceNode !== "0")) {
      const terminals = [
        ["P", probe.signalNode, probe.signalSourceId],
        ["N", probe.referenceNode, probe.referenceSourceId],
      ] as const
      for (const [suffix, signalNode, signalSourceId] of terminals) {
        probes.push({
          ...probe,
          name: `${probe.name}_${suffix}`,
          simulationVoltageProbeId: `${probe.simulationVoltageProbeId}_${suffix}`,
          column: probes.length + 1,
          signalNode,
          signalSourceId: signalSourceId!,
          referenceNode: "0",
          referenceSourceId: channelNetlist.groundSourcePortId,
        })
      }
    }
    const corner = this.input.modeling.ibisCorner ?? "typical"
    const die = dieNodes({ netlist: channelNetlist })
    const probeAtReceiverDie = this.input.modeling.probeAtReceiverDie === true
    if (probeAtReceiverDie)
      probes = probesAtReceiverDie({
        probes,
        pads: die.pads,
        receiverPorts: new Set(
          receiverPaths.map((path) => path.toSourcePortId),
        ),
      })
    if (
      this.input.modeling.supplyImpedance ||
      db.simulation_voltage_source.list().length ||
      this.input.modeling.ibisCorner !== undefined
    )
      probes.push(...dieRailProbes({ rails: die.rails, offset: probes.length }))
    // Save probe nodes and behavioural-source branch dependencies.
    const probeNodes = probes.flatMap((probe) => [
      probe.signalNode,
      probe.referenceNode,
    ])
    const savedNodes = probeNodes.filter((node) => node !== "0")
    const voltageSaves = [...new Set(savedNodes)].map((node) => `v(${node})`)
    const save = [...voltageSaves, ...saved].join(" ")
    lines.push(
      ...routedControl({
        saved: save,
        stepSeconds,
        durationSeconds,
      }),
    )
    const connectivity = getSourcePortConnectivityMapFromCircuitJson(
      db.toArray(),
    )
    const ground = sourceNetMembers({
      connectivity,
      memberId: channelNetlist.groundSourcePortId,
    })
    const powerReferences = geometry.sections.flatMap((slice) => {
      return slice.references
        .filter((plane) => !ground.has(plane.sourceNetId))
        .map((plane) => ({
          plane,
          traces: slice.wires.map((wire) => wire.pcbTraceId),
          start: slice.startMm,
          end: slice.endMm,
        }))
    })
    const mapped = new Set(
      models.flatMap((model) => Object.values(model.spicePinMapping)),
    )
    const external = ports.filter((port) => {
      if (mapped.has(port.source_port_id)) return false
      const point: CopperPoint = [port.x, port.y]
      return port.layers.some((layer) =>
        findPadContactWire({
          geometry,
          pcbPortId: port.pcb_port_id,
          layer,
          point,
        }),
      )
    })
    const { maskThicknessSource } = extracted
    const maskDescription = {
      assumed: "assumed; absent from stackup",
      stackup: "stackup",
      explicit: "explicit material option",
    }[maskThicknessSource]
    const warnings = [
      ...extracted.warnings,
      ...transitions.warnings,
      ...models.flatMap((model) => model.warnings),
      [
        stackupLabel,
        `mask thickness ${materials.maskThicknessMm} mm (${maskDescription}).`,
        `Mask er=${materials.maskRelativePermittivity}, tan(delta)=${materials.maskLossTangent}`,
        `and laminate tan(delta)=${materials.laminateLossTangent}; explicit assumptions, not measured material data.`,
      ].join(" "),
      [
        "Numerical DC anchors: 1 Gohm per coarse route node;",
        "removes open-neighbour common-mode singularities without substituting a vendor load.",
      ].join(" "),
      [
        "Coplanar pours are not discretized into finite strip conductors;",
        "actual pours supply vertical references only.",
        "Their lateral shielding/coupling remains unqualified.",
      ].join(" "),
      [
        "Absent copper-layer volume is filled with nearest laminate;",
        materials.copperRoughnessRmsUm
          ? `Hammerstad-Jensen loss on all foil walls at ${materials.copperRoughnessRmsUm} um RMS, smooth barrels.`
          : "Smooth copper assumed.",
        "Etch trapezoids and bend excess capacitance omitted.",
      ].join(" "),
      [
        "Oblique corrections apply selected-net to scoped-neighbour encounters within the same/adjacent layers;",
        "neighbour-to-neighbour oblique coupling is omitted.",
        "Added pair C uses existing isolated self C, a weak-coupling approximation.",
        "Placement is at the nearest ladder node; spacing is rounded outward to 1 um.",
      ].join(" "),
      [
        "Oblique surrogate blocked by an intervening local infinite reference plane is recorded as shielded,",
        "with plane-edge/aperture fringing omitted.",
      ].join(" "),
      "Power rail wires are ideal AC electrodes: their longitudinal impedance and power-plane impedance are omitted.",
      [
        `${external.length} external neighbour port bodies have open/ideal-logical terminations`,
        "without additional vendor die models; actual endpoint IDs are recorded.",
        "This is a candidate channel experiment,",
        "not a complete board/PDN simulation.",
      ].join(" "),
    ]
    if (ladder.cellPlaneTimes)
      warnings.push(
        "Reference diffusion is local to coupled skin groups. Null cell times use a half-space when return surfaces differ or are unknown.",
      )
    if (planeDiffusionSeconds || ladder.cellPlaneTimes?.some((t) => t !== null))
      warnings.push(
        "Finite foil diffusion uses the shared skin remainder, including mutual terms. DC return spreading is approximated by the high-frequency current footprint.",
      )
    else
      warnings.push(
        "Reference foil uses the half-space skin model. Standard mode or nonuniform reference diffusion times omit finite sheet resistance.",
      )
    // The full loss basis is fitted through 5 GHz. Use the same two-bandwidth guard as pole selection.
    const fitLimitHz = 5e9
    const edgeBandwidthHz = 0.35 / fastestEdgeSeconds
    if (2 * edgeBandwidthHz > fitLimitHz)
      warnings.push(
        "Twice the estimated edge bandwidth exceeds the 5 GHz loss fit. High-frequency loss is extrapolated.",
      )
    const endpointNodes = Object.fromEntries(
      receiverPaths.flatMap(({ fromSourcePortId, toSourcePortId }) => [
        [
          fromSourcePortId,
          routedNode({ nodeMap: channelNetlist.nodeMap, id: fromSourcePortId }),
        ],
        [
          toSourcePortId,
          routedNode({ nodeMap: channelNetlist.nodeMap, id: toSourcePortId }),
        ],
      ]),
    )
    const evidence = {
      plane_diffusion_seconds: planeDiffusionSeconds,
      cell_plane_diffusion_seconds: ladder.cellPlaneTimes,
      ibis_corner: corner,
      probe_at_receiver_die: probeAtReceiverDie,
      supply_impedance: this.input.modeling.supplyImpedance,
      endpoint_nodes: endpointNodes,
      probes,
      label: stackupLabel,
      stackup: geometry.stackup,
      materials,
      mask_thickness_source: maskThicknessSource,
      options: {
        riseSeconds: fastestEdgeSeconds,
        refinement,
        panels,
        spiceOptions: { reltol, abstol, vntol },
        currentToleranceA: abstol,
        cellsPerRise,
        stepSeconds,
        durationSeconds,
      },
      scope,
      warnings,
      cells: ladder.cells,
      loss_poles: ladder.lossPoleCount,
      capped_skin_cells: ladder.cappedSkinCells,
      maximum_cell_delay_s: ladder.maximumDelaySeconds,
      coupling: extracted.pairCouplings,
      unique_cross_sections:
        extracted.crossSectionSolutions.length + oblique.solves,
      oblique_cross_sections: oblique.solves,
      oblique_encounters: oblique.records,
      sections: extracted.solvedWireSections.length,
      geometry_wires: geometry.wires.length,
      wires: geometry.wires,
      vias: geometry.vias,
      power_references: powerReferences,
      copper_overlap_patches: geometry.wires.filter(
        (wire) => wire.joins?.length,
      ),
      transitions: transitions.records,
      external_open_ports: external.map((port) => port.source_port_id),
      assembly: models.map((model) => ({
        name: model.name,
        metadata: model.metadata,
        warnings: model.warnings,
        sourceEvidence: model.sourceEvidence,
      })),
      routes: receiverPaths.map((receiverPath) => {
        const wires = geometry.wires.filter(
          (wire) => wire.sourceTraceId === receiverPath.sourceTraceId,
        )
        const {
          channelName,
          fromSourcePortId,
          toSourcePortId,
          sourceTraceId,
          sourceTraceIds,
        } = receiverPath
        const route = {
          port: channelName,
          from: fromSourcePortId,
          to: toSourcePortId,
          sourceTraceId,
          sourceTraceIds,
        }
        return {
          ...route,
          length_mm: wires.reduce(
            (sum, wire) =>
              sum + wire.longitudinalMaxMm - wire.longitudinalMinMm,
            0,
          ),
        }
      }),
      cross_sections: extracted.crossSectionSolutions.map(
        ({ crossSectionKey, rlgcMatrices }) => ({
          geometry: JSON.parse(crossSectionKey),
          C: rlgcMatrices.capacitanceFaradsPerMeter,
          L: rlgcMatrices.externalInductanceHenriesPerMeter,
          dcResistance: rlgcMatrices.dcResistanceOhmsPerMeter,
          skinResistance: rlgcMatrices.totalSkinResistanceOhmsPerMeterPerSqrtHz,
          dielectricLoss: rlgcMatrices.dielectricLossFaradsPerMeter,
          diagnostics: rlgcMatrices.diagnostics,
        }),
      ),
      slices: extracted.solvedWireSections.map((slice) => ({
        start: slice.startMm,
        end: slice.endMm,
        point: getWirePoint({
          wire: slice.wires[0],
          positionMm: (slice.startMm + slice.endMm) / 2,
        }),
        wires: slice.wires.map((wire) => wire.wireIndex),
        references: slice.references,
        key: slice.crossSectionKey,
      })),
    }
    evidence.warnings.unshift(...this.input.warnings)
    this.obliqueRecords = oblique.records
    const deck = `${lines.join("\n")}\n`
    const request = routedRequest({ deck })
    const compiled = snapshot<Deck>({
      simulationPcbTransientChannelSimulationId: id,
      name: this.input.name,
      deck,
      requestSha256: sha256(JSON.stringify(request)),
      probes,
      durationSeconds,
      stepSeconds,
      evidence,
    })
    const artifactScope = rootScope("simulation").child(
      this.input.artifactPrefix,
    )
    this.artifacts = Object.freeze([
      artifactScope.text("simulation.cir", deck),
      artifactScope.json("evidence.json", evidence),
    ])
    return compiled
  }
  /** No partial deck can be executed. */
  override getOutput(): Experiment {
    if (!this.output) throw new Error("Route network is incomplete")
    return this.output
  }
  /** Files emitted by ladder and deck assembly. */
  getArtifacts(): readonly Artifact[] {
    return this.artifacts
  }
  /** Input snapshots only. */
  override getConstructorParams(): ConstructorParameters<
    typeof ChannelNetworkAssemblySolver
  > {
    return [this.input]
  }

  /**
   * Coupling bands between parallel sections (width grows with k), ladder cells as ticks across the selected
   * copper, and every modelled via with the shared glyph.
   */
  override visualize(): GraphicsObject {
    const { copper: geometry, scope, rlgc: extracted, circuitJson } = this.input
    const circuit = cloneCircuitJson(circuitJson)
    if (!geometry || !extracted) return routeBoardDrawing({ circuit, scope })
    const view = routeView({ circuit, scope })
    let drawing = routeBoardDrawing({ circuit, scope })
    let built: Set<number> | undefined
    if (!this.output) built = new Set(this.ladder?.wireNodes.keys() ?? [])
    const bands = extracted.solvedWireSections
      .flatMap((slice) =>
        slice.wires.flatMap((a, i) =>
          slice.wires.slice(i + 1).map((b, offset) => {
            const j = i + offset + 1
            const k = Math.max(
              Math.abs(slice.rlgcMatrices.capacitanceFaradsPerMeter[i][j]) /
                Math.sqrt(
                  slice.rlgcMatrices.capacitanceFaradsPerMeter[i][i] *
                    slice.rlgcMatrices.capacitanceFaradsPerMeter[j][j],
                ),
              Math.abs(
                slice.rlgcMatrices.externalInductanceHenriesPerMeter[i][j],
              ) /
                Math.sqrt(
                  slice.rlgcMatrices.externalInductanceHenriesPerMeter[i][i] *
                    slice.rlgcMatrices.externalInductanceHenriesPerMeter[j][j],
                ),
            )
            return {
              slice,
              a,
              b,
              k,
            }
          }),
        ),
      )
      .filter(({ a, b, k }) => {
        const visibleCoupling = k >= MINIMUM_DRAWN_COUPLING
        if (!visibleCoupling) return false
        if (!view.traces.has(a.pcbTraceId) && !view.traces.has(b.pcbTraceId))
          return false
        return !built || (built.has(a.wireIndex) && built.has(b.wireIndex))
      })
      .sort((p, q) => q.k - p.k)
      .slice(0, 800)
    for (const { slice, a, b, k } of bands) {
      const middle = (a.lateralOffsetMm + b.lateralOffsetMm) / 2
      const half =
        (Math.max(
          0,
          Math.abs(a.lateralOffsetMm - b.lateralOffsetMm) -
            (a.widthMm + b.widthMm) / 2,
        ) /
          2) *
        Math.min(1, k / 0.25)
      drawing.polygons!.push({
        points: [
          offsetPoint({
            wire: a,
            position: slice.startMm,
            transverse: middle - half,
          }),
          offsetPoint({
            wire: a,
            position: slice.endMm,
            transverse: middle - half,
          }),
          offsetPoint({
            wire: a,
            position: slice.endMm,
            transverse: middle + half,
          }),
          offsetPoint({
            wire: a,
            position: slice.startMm,
            transverse: middle + half,
          }),
        ],
        fill: routeTones.coupling,
        stroke: "none",
        label: `k ${k.toFixed(2)}`,
      })
    }
    const wires = new Map(geometry.wires.map((wire) => [wire.wireIndex, wire]))
    const nodes = [...(this.ladder?.wireNodes ?? [])].flatMap(
      ([id, samples]) => {
        const wire = wires.get(id)
        if (!view.traces.has(wire?.pcbTraceId ?? "")) return []
        return samples.map((sample) => ({
          wire: wire!,
          position: sample.position,
        }))
      },
    )
    for (const { wire, position } of routeDisplayItems({
      items: nodes,
      limit: 1500,
    })) {
      const [x, y] = getWirePoint({ wire, positionMm: position })
      drawing.lines!.push({
        points: [-1, 1].map((sign) => ({
          x: x - sign * wire.direction[1] * wire.widthMm * 1.4,
          y: y + sign * wire.direction[0] * wire.widthMm * 1.4,
        })),
        strokeColor: routeTones.cell,
        strokeWidth: wire.widthMm * 0.3,
      })
    }
    for (const record of routeDisplayItems({
      items: this.obliqueRecords,
      limit: 120,
    })) {
      if (!Array.isArray(record.wires) || record.wires.length !== 2) continue
      const pair = (record.wires as number[]).map((id) => wires.get(id))
      if (!pair[0] || !pair[1]) continue
      const near = findClosestWirePoints({
        firstWire: pair[0],
        secondWire: pair[1],
      })
      drawing.lines!.push({
        points: [near.firstPoint, near.secondPoint].map(([x, y]) => ({ x, y })),
        strokeColor: routeTones.coupling,
        strokeWidth: view.unit * 0.3,
      })
    }
    const records = this.output?.deck?.evidence.transitions
    let transitions: Record<string, unknown>[] = []
    if (Array.isArray(records)) transitions = records
    const physical = new Map(
      cju([...circuit])
        .pcb_via.list()
        .map((item) => [item.pcb_via_id, item]),
    )
    const { minX, maxX, minY, maxY } = view.focus
    const selected = geometry.wires.filter((wire) =>
      view.traces.has(wire.pcbTraceId),
    )
    let width = view.unit
    if (selected.length)
      width =
        selected.reduce((sum, wire) => sum + wire.widthMm, 0) / selected.length
    for (const record of transitions) {
      if (record.kind !== "via") continue
      const via = physical.get(String(record.id))
      if (
        via &&
        via.x >= minX &&
        via.x <= maxX &&
        via.y >= minY &&
        via.y <= maxY
      )
        drawing.polygons!.push(
          ...routeVia({
            center: via,
            radius: width * 1.4,
          }),
        )
    }
    // The pane unrolls each net with its ladder cells as ticks and its coupling as violet under the bar.
    const unrolled = routeUnrolled({ view, wires: geometry.wires })
    const lengths = routeLengths({ circuit, view })
    const rows = new Map<RouteStripRow["net"]["label"], RouteStripRow>(
      lengths.map((row) => [
        row.net.label,
        {
          ...row,
          length: unrolled.lengths.get(row.net) ?? row.length,
          ticks: [],
          bands: [],
        },
      ]),
    )
    for (const { wire, position } of nodes) {
      const at = unrolled.along({ id: wire.wireIndex, position })
      if (at) rows.get(at.net.label)?.ticks!.push(at.distance)
    }
    for (const { slice, a, b, k } of bands)
      for (const wire of [a, b]) {
        const from = unrolled.along({
          id: wire.wireIndex,
          position: slice.startMm,
        })
        const to = unrolled.along({ id: wire.wireIndex, position: slice.endMm })
        if (from && to)
          rows
            .get(from.net.label)
            ?.bands!.push({ from: from.distance, to: to.distance, k })
      }
    drawing = withRouteDrawing({
      drawing: drawing,
      overlay: routeStrip({ pane: view.pane, rows: [...rows.values()] }),
    })
    if (this.failed)
      drawing.texts!.push(
        ...routeFailure({
          box: view.pane,
          message: this.error ?? "Network rejected",
        }),
      )
    return drawing
  }
}

/** Resolves a physical point on a routed wire to its electrical node. */
export type RouteEndpoint = (input: {
  wire: TraceWire
  point: Readonly<CopperPoint>
}) => string
