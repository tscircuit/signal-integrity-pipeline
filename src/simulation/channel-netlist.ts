import { cju } from "@tscircuit/circuit-json-util"
import { BaseSolver } from "@tscircuit/solver-utils"
import type { GraphicsObject } from "graphics-debug"
import {
  cloneCircuitJson,
  routeBoardDrawing,
  routeBuffers,
  routeFailure,
  routeLengths,
  routePinDirection,
  routePortPoint,
  routeStrip,
  routeTones,
  routeView,
  withRouteDrawing,
} from "../board"
import {
  type CompiledIbisComponent,
  captureIbisSources,
  compileBuffers,
  ibisAssembly,
  type ValidatedIbisSources,
  validateIbisSources,
} from "../buffers"
import {
  type Artifact,
  type ArtifactScope,
  type Produced,
  rootScope,
  snapshot,
} from "../kernel"
import type { Experiment, Netlist } from "../model"
import { generalDeclarations } from "./declarations"
import { fail } from "./diagnostics"
import { electricalSources } from "./netlist"
import { modelRunDefinition } from "./netlist/model-run-definition"
import { portComponentOutlines } from "./port-component-outlines"
import type { CircuitNodes, Declarations } from "./types"

/** Validated experiment, electrical nodes and buffer sources for the current run. */
interface ChannelNetlistState {
  experiment: Declarations["experiments"][number]
  nodes: CircuitNodes
  physicalSupply: boolean
  electricalLines: string[]
  sources: Produced<ValidatedIbisSources>
  scope: ArtifactScope
}

/** Allocate electrical nodes and compile one IBIS model per step. */
export class ChannelNetlistSolver extends BaseSolver {
  override MAX_ITERATIONS = Infinity

  private readonly input: Experiment
  private state?: ChannelNetlistState
  private readonly models: CompiledIbisComponent[] = []
  private output?: Experiment
  private artifacts: readonly Artifact[] = []

  /** Capture the board, experiment inputs and raw IBIS sources for this run. */
  constructor(input: Experiment) {
    super()
    if (!input.scope) throw new Error(`Experiment ${input.id} is missing scope`)
    this.input = Object.freeze({
      id: input.id,
      name: input.name,
      circuitJson: snapshot(input.circuitJson),
      copper: input.copper,
      rlgc: input.rlgc,
      viaCoaxDiameterMm: snapshot(input.viaCoaxDiameterMm),
      referenceTransferInductanceH: snapshot(
        input.referenceTransferInductanceH,
      ),
      materials: input.materials,
      panelsPerEdge: input.panelsPerEdge,
      ...snapshot({
        scope: input.scope,
        timing: input.timing,
        requiredSourcePortIds: input.requiredSourcePortIds,
        warnings: input.warnings,
        receiverPaths: input.receiverPaths,
        traceContacts: input.traceContacts,
        modeling: input.modeling,
        ibisSwitchingCoefficientTolerance:
          input.ibisSwitchingCoefficientTolerance,
        controls: input.controls,
        artifactPrefix: input.artifactPrefix,
      }),
      ibisSources: captureIbisSources(input.ibisSources),
    })
  }

  /** Resolve the plan and validate every IBIS source it uses. */
  private initialize(): ChannelNetlistState {
    const {
      circuitJson,
      receiverPaths,
      traceContacts,
      modeling,
      controls,
      ibisSources,
      artifactPrefix,
    } = this.input
    const experimentCount = circuitJson.filter(
      ({ type }) => type === "simulation_experiment",
    ).length
    if (experimentCount !== 1)
      fail(
        "simulation_experiment",
        `Channel netlist requires exactly one experiment, got ${experimentCount}`,
      )
    const circuit = cloneCircuitJson(circuitJson)
    const { experiments, nodes } = generalDeclarations({
      circuit,
      receiverPaths,
      traceContacts,
      modeling,
      controls,
    })
    const [experiment] = experiments
    const { lines, sourceBindings } = electricalSources({
      circuit,
      modeling,
      nodes,
    })
    const probes = [...experiment.probes]
    if (modeling.supplyImpedance) {
      for (const [i, source] of sourceBindings.entries()) {
        if (!source.hasFeed) continue
        if (probes.some((p) => p.name === `SUPPLY_${i}`))
          throw new Error(`Duplicate supply probe SUPPLY_${i}`)
        probes.push({
          name: `SUPPLY_${i}`,
          simulationVoltageProbeId: `supply_feed_${i}`,
          column: probes.length + 1,
          signalSourceId: source.positive,
          referenceSourceId: source.negative,
          signalNode: source.positiveNode,
          referenceNode: source.negativeNode,
        })
      }
    }
    const scope = rootScope("buffers").child(artifactPrefix)
    return {
      experiment: { ...experiment, probes },
      nodes,
      physicalSupply: circuit.some(
        (record) => record.type === "simulation_voltage_source",
      ),
      electricalLines: lines,
      sources: validateIbisSources({
        models: experiment.models,
        ibisSources,
        scope,
      }),
      scope,
    }
  }

  /** Compile the next model and publish the netlist after the last one. */
  override _step(): void {
    this.state ??= this.initialize()
    const { experiment, sources } = this.state
    const model = experiment.models[this.models.length]
    const packageRails =
      this.input.modeling.supplyImpedance !== undefined ||
      this.state.physicalSupply
    const [[compiled]] = compileBuffers({
      validated: sources.value,
      plans: [{ ...experiment, models: [model] }],
      define: (
        args: Pick<Parameters<typeof modelRunDefinition>[0], "model" | "plan">,
      ) =>
        modelRunDefinition({
          ...args,
          corner: this.input.modeling.ibisCorner,
          packageRails,
          parallelRailPins: this.input.modeling.parallelRailPins,
        }),
      ibisSwitchingCoefficientTolerance:
        this.input.ibisSwitchingCoefficientTolerance,
    })
    if (packageRails) {
      this.models.push({
        ...compiled,
        warnings: [
          ...compiled.warnings,
          "Package rails follow board sources. IBIS switching coefficients retain the selected corner bias. Large rail excursions invalidate this approximation.",
        ],
      })
    } else this.models.push(compiled)
    this.stats = { models: this.models.length }
    if (this.models.length !== experiment.models.length) return
    this.finalize(this.state)
    this.solved = true
  }

  /** Publish a frozen node map, compiled buffers and assembly artifacts. */
  private finalize({
    experiment,
    nodes,
    electricalLines,
    sources,
    scope,
  }: ChannelNetlistState): void {
    const {
      id,
      probes,
      durationSeconds,
      startTimeSeconds,
      maxStepSeconds,
      states,
      stimuli,
    } = experiment
    const netlist = snapshot<Netlist>({
      probes,
      nodeMap: nodes.mapping,
      groundSourcePortId: nodes.groundSourcePortId,
      electricalLines,
      models: this.models.map(
        ({
          name,
          source,
          spicePinMapping,
          metadata,
          warnings,
          sourceEvidence,
        }) => ({
          name,
          source,
          spicePinMapping,
          metadata,
          warnings,
          sourceEvidence,
        }),
      ),
    })
    const assembly = ibisAssembly({ models: this.models, experiment: scope })
    const nodeMapArtifact = rootScope("simulation")
      .child(this.input.artifactPrefix)
      .json("electrical-node-map.json", {
        nodes: nodes.mapping,
        channelReferenceSourcePortId: nodes.groundSourcePortId,
      })
    this.artifacts = snapshot([
      ...sources.artifacts,
      ...assembly.artifacts,
      nodeMapArtifact,
    ])
    this.output = Object.freeze({
      ...this.input,
      timing: Object.freeze({
        ...this.input.timing,
        durationSeconds,
        startTimeSeconds,
        maxStepSeconds,
      }),
      controls: snapshot({ ...this.input.controls, [id]: { states, stimuli } }),
      netlist,
    })
  }

  /** Return the completed netlist and its artifacts. */
  override getOutput(): Experiment {
    if (!this.output) throw new Error("Channel netlist is incomplete")
    return this.output
  }

  /** Files emitted by model compilation and node allocation. */
  getArtifacts(): readonly Artifact[] {
    return this.artifacts
  }

  /** Return the captured solver input. */
  override getConstructorParams(): ConstructorParameters<
    typeof ChannelNetlistSolver
  > {
    return [this.input]
  }

  /**
   * Draw compiled buffers at their signal pins and rail pins as grey dots.
   * Missing buffers are outlined in red.
   */
  override visualize(): GraphicsObject {
    const copperScope = this.input.scope
    const circuit = cloneCircuitJson(this.input.circuitJson)
    const view = routeView({ circuit, scope: copperScope })
    let drawing = routeBoardDrawing({ circuit, scope: copperScope })
    const db = cju([...circuit])
    const pcbPorts = new Map(
      db.pcb_port.list().map((port) => [port.source_port_id, port]),
    )
    const components = new Map(
      db.pcb_component
        .list()
        .map((component) => [component.pcb_component_id, component]),
    )
    const outlineContext = {
      pcbPorts,
      components,
      unit: view.unit,
    }
    const buffers = this.models.flatMap((model) => {
      drawing.polygons!.push(
        ...portComponentOutlines({
          ports: Object.values(model.spicePinMapping),
          color: routeTones.via,
          label: model.name,
          context: outlineContext,
        }),
      )
      return [...new Set(Object.values(model.spicePinMapping))].flatMap(
        (id) => {
          const point = routePortPoint({ circuit, sourcePortId: id })
          if (!point) return []
          const mappedSignal = this.input.receiverPaths.some(
            (mapping) =>
              mapping.fromSourcePortId === id || mapping.toSourcePortId === id,
          )
          if (
            !mappedSignal ||
            !model.metadata.pins.some((pin) => pin.port === id)
          ) {
            drawing.circles!.push({
              center: point,
              radius: view.unit * 0.3,
              fill: routeTones.quiet,
              stroke: routeTones.quiet,
            })
            return []
          }
          const net = view.ports.get(id)
          return [
            {
              point,
              direction: routePinDirection({ circuit, view, pin: point }),
              color: net?.color ?? routeTones.copper,
              driver: Boolean(
                this.state?.experiment.states.some(
                  (state) => state.source_port_id === id && state.is_output,
                ),
              ),
              label: net?.label,
            },
          ]
        },
      )
    })
    drawing.polygons!.push(...routeBuffers({ buffers, unit: view.unit }))
    // Each bound net unrolled, its driver and receiver glyphs at the ends once both are bound.
    const bound = new Set(buffers.map((buffer) => buffer.label))
    drawing = withRouteDrawing({
      drawing: drawing,
      overlay: routeStrip({
        pane: view.pane,
        rows: routeLengths({ circuit, view }).filter((row) =>
          bound.has(row.net.label),
        ),
        buffers: { driver: true, receiver: true },
      }),
    })
    if (this.failed) {
      drawing.polygons!.push(
        ...portComponentOutlines({
          ports: this.input.receiverPaths.flatMap((mapping) => [
            mapping.fromSourcePortId,
            mapping.toSourcePortId,
          ]),
          color: routeTones.failure,
          label: "unbound",
          context: outlineContext,
        }),
      )
      drawing.texts!.push(
        ...routeFailure({
          box: view.pane,
          message: this.error ?? "Channel netlist unavailable",
        }),
      )
    }
    return drawing
  }
}
