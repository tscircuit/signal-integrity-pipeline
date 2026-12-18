import { cju } from "@tscircuit/circuit-json-util"
import type { PcbSmtPad, PcbVia } from "circuit-json"
import { getFullConnectivityMapFromCircuitJson } from "circuit-json-to-connectivity-map"
import {
  type CircuitJson,
  findPadContactWire,
  findWireReferences,
  getSourcePortConnectivityMapFromCircuitJson,
  polygonContains,
  resolveRouteVias,
  type SourceNetId,
  type SourcePortId,
  sourceNetMembers,
} from "../board"
import { hypotenuse } from "../kernel"
import type { Board, Copper, Scope } from "../model"
import { adjacentReferences } from "./adjacent-references"
import type { RouteEndpoint } from "./channel-network-assembly"
import { fail } from "./diagnostics"
import { layerHeight } from "./layer-height"
import { padArea } from "./pad-area"
import { referenceHeight } from "./reference-height"
import { referenceTransfer } from "./reference-transfer"
import { barrelCapacitance } from "./transitions/barrel-capacitance"
import {
  MM_PER_METRE,
  VACUUM_PERMITTIVITY,
} from "./transitions/barrel-constants"
import { barrelInductance } from "./transitions/barrel-inductance"
import { barrelSkin } from "./transitions/barrel-skin"
import { openStub } from "./transitions/open-stub"
import { spanAntipad } from "./transitions/span-antipad"
import { spanPermittivity } from "./transitions/span-permittivity"
import { type ViaFieldKey, viaField } from "./transitions/via-field"
import { type ViaPort, viaLoops } from "./transitions/via-loops"
import { viaPlaneAntipads } from "./via-antipads"

/** Match via centers and layer heights within their respective tolerances (mm). */
const VIA_POSITION_TOLERANCE = 1e-5

/** Minimum separation between copper heights treated as distinct (mm). */
const LAYER_HEIGHT_TOLERANCE = 1e-6

/** Diameter-to-radius and square-millimetre conversion in the plated annulus resistance. */
const ANNULUS_AREA_DIVISOR = 4e6

/** Evidence for a stamped via or surface-mount pad. */
export interface RouteTransition {
  kind: string
  id: PcbVia["pcb_via_id"] | PcbSmtPad["pcb_smtpad_id"]
  inductanceH?: number
  capacitanceF?: number
  [key: string]: unknown
}

/** Stamps and evidence emitted by the route discontinuity models. */
export interface RouteTransitions {
  lines: string[]
  records: RouteTransition[]
  warnings: string[]
}

/** Lumped barrels/stubs, actual pad areas and local GND-via return-loop estimates. */
export function routeTransitions({
  circuit,
  scope,
  geometry,
  endpoint,
  groundPort,
  fastestEdgeSeconds,
  viaCoaxDiameterMm,
  referenceTransferInductanceH,
  refinement = 1,
}: {
  viaCoaxDiameterMm?: Board["viaCoaxDiameterMm"]
  referenceTransferInductanceH?: Board["referenceTransferInductanceH"]
  fastestEdgeSeconds?: number
  refinement?: number
  circuit: CircuitJson
  scope: Scope
  geometry: Copper
  endpoint: RouteEndpoint
  groundPort: SourcePortId | SourceNetId
}): RouteTransitions {
  const output: RouteTransitions = { lines: [], records: [], warnings: [] }
  const ports: ViaPort[] = []
  const layers = geometry.stackup.copperLayers
  const viaFields = new Map<ViaFieldKey, number>()
  // Cosine intervals per feature, checked against independent quadratic elements.
  let subdivisions = 8
  if (refinement > 1) subdivisions = 12
  if (refinement > 2) subdivisions = 16
  const db = cju([...circuit])
  const connectivity = getSourcePortConnectivityMapFromCircuitJson(db.toArray())
  const ground = sourceNetMembers({ connectivity, memberId: groundPort })
  // Routed vias carry only pcb_trace_id; the full map follows it to the net.
  const copperConnectivity = getFullConnectivityMapFromCircuitJson(db.toArray())
  const vias = db.pcb_via.list()
  const groundVias = vias.filter((via) => {
    const net = copperConnectivity.getNetConnectedToId(via.pcb_via_id)
    if (net === undefined) return false
    return copperConnectivity
      .getIdsConnectedToNet(net)
      .some((id) => ground.has(id))
  })
  const traces = db.pcb_trace.list()
  for (const trace of traces) {
    const traceId = trace.pcb_trace_id
    if (
      !scope.extractedPcbTraceIds.includes(traceId) ||
      scope.nearbyRailPcbTraceIds.includes(traceId)
    )
      continue
    const wire = geometry.wires.find(
      (wire) => wire.pcbTraceId === trace.pcb_trace_id,
    )
    if (!wire) continue
    const route = resolveRouteVias({ circuit, trace })
    for (const via of route.filter((point) => point.route_type === "via")) {
      const physical = vias.find((record) => {
        const matchingTrace =
          record.pcb_trace_id === traceId ||
          record.source_trace_id === trace.source_trace_id
        return (
          matchingTrace &&
          hypotenuse(via.x - record.x, via.y - record.y) <
            VIA_POSITION_TOLERANCE
        )
      })
      if (!physical)
        throw new Error(`${trace.pcb_trace_id}: missing physical via barrel`)
      const tag = `VT${output.records.length}`
      const a = endpoint({
        wire: { ...wire, layer: via.from_layer },
        point: [via.x, via.y],
      })
      const b = endpoint({
        wire: { ...wire, layer: via.to_layer },
        point: [via.x, via.y],
      })
      const fromLayerHeight = layerHeight({ layers, name: via.from_layer })
      const toLayerHeight = layerHeight({ layers, name: via.to_layer })
      const lo = Math.min(fromLayerHeight, toLayerHeight)
      const hi = Math.max(fromLayerHeight, toLayerHeight)
      const h = hi - lo
      const diameter =
        physical.hole_diameter + 2 * geometry.stackup.viaPlatingMm!
      const viaId = physical.pcb_via_id
      const declared = viaCoaxDiameterMm?.[viaId]
      const spans = physical.layers.map((name) => layerHeight({ layers, name }))
      const bottomMm = Math.min(lo, ...spans)
      const topMm = Math.max(hi, ...spans)
      const planes = viaPlaneAntipads({
        geometry,
        point: [physical.x, physical.y],
        connectedLayers: [via.from_layer, via.to_layer],
        lowMm: bottomMm,
        highMm: topMm,
        diameterMm: diameter,
      })
      const clearance = { planes, diameterMm: diameter, viaId }
      const antipad = spanAntipad({
        ...clearance,
        span: "barrel",
        explicitMm: declared?.barrel,
        lowMm: lo,
        highMm: hi,
      })
      const er = spanPermittivity({
        stackup: geometry.stackup,
        lowMm: lo,
        highMm: hi,
      })
      let inductanceH = barrelInductance({ height: h, diameter })
      let capacitanceF = barrelCapacitance({
        height: h,
        diameter,
        antipad,
        er,
      })
      const before = adjacentReferences({
        wire,
        layer: via.from_layer,
        via,
        geometry,
      })
      const after = adjacentReferences({
        wire,
        layer: via.to_layer,
        via,
        geometry,
      })
      const references = [...before, ...after]
      const fromHeight = referenceHeight({
        references: before,
      })
      const toHeight = referenceHeight({
        references: after,
      })
      const padAreaMm2 = Math.max(
        0,
        (Math.PI * (physical.outer_diameter ** 2 - diameter ** 2)) / 4,
      )
      const connectedEnds = [
        { refs: before, name: via.from_layer },
        { refs: after, name: via.to_layer },
      ]
      if (planes.some((p) => p.irregular))
        output.warnings.push(
          `${physical.pcb_via_id}: Irregular plane opening. Coax diameter is caller-supplied. Pad area uses the nearest copper radius.`,
        )
      const field =
        planes.length > 0 &&
        lo === layerHeight({ layers, name: layers[0].name }) &&
        hi === layerHeight({ layers, name: layers[layers.length - 1].name }) &&
        planes.every(
          (p) =>
            !p.irregular && p.antipadMm > diameter + VIA_POSITION_TOLERANCE,
        )
      if (field) {
        const pad = physical.outer_diameter
        const key = JSON.stringify([planes, diameter, pad, er])
        let capacitance = viaFields.get(key)
        if (capacitance === undefined) {
          capacitance = viaField({
            stackup: geometry.stackup,
            planes,
            diameter,
            pad,
            er,
            count: subdivisions,
          })
          viaFields.set(key, capacitance)
        }
        capacitanceF = capacitance
      }
      const padCapacitanceF = connectedEnds.map(({ refs, name }) => {
        // Both end disks already participate in the volume solve.
        if (field) return 0
        const layer = layers.find((layer) => layer.name === name)!
        return refs.reduce((sum, ref) => {
          const gap = Math.min(
            Math.abs(ref.surfaceZMm - layer.zMinMm),
            Math.abs(ref.surfaceZMm - layer.zMaxMm),
          )
          if (!(gap > LAYER_HEIGHT_TOLERANCE)) return sum
          const opening = planes.find((plane) => plane.layer === ref.layer)
          let area = padAreaMm2
          if (opening)
            area = Math.max(
              0,
              (Math.PI *
                (physical.outer_diameter ** 2 - opening.antipadMm ** 2)) /
                4,
            )
          return sum + (VACUUM_PERMITTIVITY * er * area) / gap / MM_PER_METRE
        }, 0)
      })
      const referenceLayers = [...new Set(references.map((ref) => ref.layer))]
      const groundOnly = references.every((ref) => ground.has(ref.sourceNetId))
      const candidates = groundVias
        .filter((v) => {
          if (!groundOnly || !references.length) return false
          if (
            !references.every((ref) =>
              geometry.pours.some(
                (pour) =>
                  pour.pcbCopperPourId === ref.pcbCopperPourId &&
                  polygonContains({ point: [v.x, v.y], polygon: pour.polygon }),
              ),
            )
          )
            return false
          const depths = v.layers.map((name) => layerHeight({ layers, name }))
          const bottom = Math.min(...depths) - LAYER_HEIGHT_TOLERANCE
          const top = Math.max(...depths) + LAYER_HEIGHT_TOLERANCE
          return referenceLayers.every((name) => {
            const height = layerHeight({ layers, name })
            return height >= bottom && height <= top
          })
        })
        .sort(
          (x, y) =>
            hypotenuse(x.x - via.x, x.y - via.y) -
            hypotenuse(y.x - via.x, y.y - via.y),
        )
      const nearest = candidates[0]
      let distance: number | null = null
      if (nearest) distance = hypotenuse(nearest.x - via.x, nearest.y - via.y)
      let loop: Omit<ViaPort, "line"> | undefined
      if (
        fromHeight !== undefined &&
        toHeight !== undefined &&
        Math.abs(fromHeight - toHeight) >= LAYER_HEIGHT_TOLERANCE &&
        nearest
      ) {
        loop = {
          index: output.records.length,
          tag,
          end: b,
          before,
          after,
          subdivisions,
          signal: physical,
          candidates,
          signalSpan: [fromLayerHeight, toLayerHeight],
          returnSpan: [fromHeight, toHeight],
          platingMm: geometry.stackup.viaPlatingMm!,
        }
        // Both complete posts are already integrated into the loop.
        inductanceH = 0
      }
      // Distinct plane pairs can have the same mean height.
      const sameReferences =
        before.length === after.length &&
        before.every((a) =>
          after.some((b) => a.pcbCopperPourId === b.pcbCopperPourId),
        )
      const joined =
        (sameReferences || loop !== undefined) &&
        (groundOnly ||
          new Set(references.map((ref) => ref.sourceNetId)).size === 1)
      const referenced = before.length > 0 && after.length > 0
      const transferH = referenceTransfer({
        viaId,
        declaredH: referenceTransferInductanceH?.[viaId],
        referenced,
        joined,
      })
      const unresolved = !referenced || (!joined && transferH === undefined)
      let seriesInductanceH = inductanceH
      if (transferH !== undefined) {
        // The declared loop already contains the signal barrel.
        seriesInductanceH = transferH
        inductanceH = 0
      }
      const annulus = diameter ** 2 - physical.hole_diameter ** 2
      const resistance =
        h /
        MM_PER_METRE /
        ((geometry.stackup.barrelConductivitySm * Math.PI * annulus) /
          ANNULUS_AREA_DIVISOR)
      output.lines.push(
        `R${tag} ${a} ${tag}r ${resistance}`,
        ...barrelSkin({
          tag,
          height: h,
          diameter,
          conductivity: geometry.stackup.barrelConductivitySm,
          resistance,
        }),
      )
      if (loop) ports.push({ ...loop, line: output.lines.length })
      output.lines.push(
        `L${tag} ${tag}end ${b} ${seriesInductanceH}`,
        `C${tag}a ${a} 0 ${capacitanceF / 2 + padCapacitanceF[0]}`,
        `C${tag}b ${b} 0 ${capacitanceF / 2 + padCapacitanceF[1]}`,
      )
      const stubSpans = [
        { lowMm: bottomMm, highMm: lo },
        { lowMm: hi, highMm: topMm },
      ]
      const stubs = stubSpans.map(({ lowMm, highMm }) => highMm - lowMm)
      const stubNames = ["bottomStub", "topStub"] as const
      for (const [i, stub] of stubs.entries()) {
        const span = stubNames[i]
        if (!(stub > LAYER_HEIGHT_TOLERANCE) && declared?.[span] !== undefined)
          fail(
            "via_diameter_unexpected",
            `Remove viaCoaxDiameterMm["${viaId}"].${span}. No such stub exists.`,
            {
              subjects: [
                { kind: "record", id: viaId },
                { kind: "option", id: span },
              ],
            },
          )
        if (!(stub > LAYER_HEIGHT_TOLERANCE)) continue
        const stubStart = [lo, hi][i]
        let tap = b
        if (Math.abs(fromLayerHeight - stubStart) < LAYER_HEIGHT_TOLERANCE)
          tap = a
        output.lines.push(
          ...openStub({
            tag: `${tag}s${i}`,
            tap,
            resistance: (resistance * stub) / h,
            height: stub,
            diameter,
            antipad: spanAntipad({
              ...clearance,
              ...stubSpans[i],
              span,
              explicitMm: declared?.[span],
            }),
            er: spanPermittivity({
              stackup: geometry.stackup,
              ...stubSpans[i],
            }),
          }),
        )
      }
      const record: RouteTransition = {
        kind: "via",
        id: physical.pcb_via_id,
        inductanceH,
        capacitanceF,
        barrelRelativePermittivity: er,
        returnInductanceH: 0,
        nearestGroundVia: nearest?.pcb_via_id ?? null,
        groundViaDistanceMm: distance,
        stubsMm: stubs,
        antipadMm: antipad,
        references,
        resistanceOhm: resistance,
        padAreaMm2,
        padCapacitanceF,
      }
      if (field) record.viaFieldSubdivisions = subdivisions
      if (transferH !== undefined) {
        record.returnInductanceH = transferH
        record.referenceTransferInductanceH = transferH
        output.warnings.push(
          `${viaId}: using a caller-supplied reference transfer loop inductance of ${transferH} H. The value replaces the barrel inductance and is a modeling input, not a solved return path.`,
        )
      }
      if (planes.length) record.planeAntipads = planes
      if (declared) {
        record.viaCoaxDiameterMm = declared
        output.warnings.push(
          `${viaId}: using caller-supplied equivalent coax diameters in mm ${JSON.stringify(declared)}. These values are modeling inputs, not measured plane openings.`,
        )
      }
      if (unresolved) {
        record.unresolvedReturn = true
        record.returnInductanceH = null
        output.warnings.push(
          `${physical.pcb_via_id}: unresolved reference transfer. Only the signal barrel is modeled for series inductance. Deck assembly requires a resolved return path.`,
        )
      }
      output.records.push(record)
      if (!groundOnly) {
        const assumption =
          "ground stitches cannot bridge a power plane. The ideal AC reference omits capacitor transfer and PDN impedance"
        output.warnings.push(
          `${physical.pcb_via_id}: reference includes a different-net power plane; ${assumption}`,
        )
      }
    }
  }
  for (const loop of viaLoops({
    ports,
    layers,
    subdivisions,
    platingMm: geometry.stackup.viaPlatingMm!,
  })) {
    const { port, mutual } = loop
    const record = output.records[port.index]
    record.returnInductanceH = loop.inductanceH
    record.returnStitches = loop.stitches
    record.planeSpreading = loop.planeSpreading
    output.lines[port.line] =
      `L${port.tag} ${port.tag}end ${port.end} ${loop.inductanceH}`
    if (mutual.length) record.mutualInductances = mutual
    for (const other of mutual) {
      if (other.index >= port.index) continue
      output.lines.push(
        `K${port.tag}_${other.index} L${port.tag} LVT${other.index} ${other.coefficient}`,
      )
    }
    if (
      fastestEdgeSeconds !== undefined &&
      loop.stitches.some((s) => s.vacuumTransitSeconds >= fastestEdgeSeconds)
    )
      output.warnings.push(
        `${record.id}: even vacuum transit between via centers spans a full input edge for at least one return stitch. The static return model omits propagation delay. Inspect returnStitches before using this estimate.`,
      )
  }
  for (const port of db.pcb_port.list()) {
    const pad = db.pcb_smtpad.getWhere({ pcb_port_id: port.pcb_port_id })
    if (!pad) continue
    const wire = findPadContactWire({
      geometry,
      pcbPortId: port.pcb_port_id,
      layer: pad.layer,
      point: [port.x, port.y],
    })
    if (!wire) continue
    const position = port.x * wire.direction[0] + port.y * wire.direction[1]
    const padWire = {
      ...wire,
      layer: pad.layer,
      lateralOffsetMm: -port.x * wire.direction[1] + port.y * wire.direction[0],
    }
    const references = findWireReferences({
      geometry,
      wire: padWire,
      positionMm: position,
    })
    const layer = layers.find((layer) => layer.name === pad.layer)!
    const area = padArea(pad)
    const gaps = references.map((plane) =>
      Math.min(
        Math.abs(plane.surfaceZMm - layer.zMinMm),
        Math.abs(plane.surfaceZMm - layer.zMaxMm),
      ),
    )
    const gap = Math.min(...gaps)
    if (!(area > 0 && gap > 0 && Number.isFinite(gap))) {
      fail(
        "electrical_input",
        `${pad.pcb_smtpad_id}: invalid pad/reference geometry`,
        { subjects: [{ kind: "record", id: pad.pcb_smtpad_id }] },
      )
    }
    const capacitanceF =
      (VACUUM_PERMITTIVITY * geometry.stackup.relativePermittivity! * area) /
      gap /
      MM_PER_METRE
    output.lines.push(
      `CPAD${output.records.length} ${endpoint({ wire: padWire, point: [port.x, port.y] })} 0 ${capacitanceF}`,
    )
    output.records.push({
      kind: "pad",
      id: pad.pcb_smtpad_id,
      capacitanceF,
      areaMm2: area,
      gapMm: gap,
    })
  }
  output.warnings.push(
    [
      "Magnetic coupling covers only signals spanning the same pair of ground pours with one reference at each end. Same-side exterior leads use free-space filaments. Other via pairs, mutual capacitance and via-to-trace coupling are omitted;",
      "ground loops use all eligible spanning stitches, equipotential planes and outer-wall barrel skin loss.",
    ].join(" "),
  )
  if (output.records.some((record) => record.planeSpreading))
    output.warnings.push(
      "Plane spreading assumes infinite uninterrupted parallel planes with surface currents on round posts. External leads use separate self inductances. Slots and cavity modes are omitted.",
    )
  if (viaFields.size) {
    output.warnings.push(
      "Vias with viaFieldSubdivisions include both end pads and fringing in an isolated axisymmetric field with layered substrate, averaged resin in foil clearances and ideal return planes. Other vias use coax and separate pad estimates. Internal pads are omitted.",
    )
  } else {
    output.warnings.push(
      [
        "Via pads use connected-end annular parallel-plate capacitance;",
        "nonfunctional internal pads are unspecified and omitted. Antipad edge fringing is not resolved.",
      ].join(" "),
      [
        "Via capacitance uses enclosed reference-plane openings as coaxial clearances.",
        "Missing or irregular openings require a caller-supplied equivalent diameter.",
      ].join(" "),
    )
  }
  output.warnings.push(
    [
      "Return-loop L is signal-referred at the via;",
      "ideal equipotential planes omit shared plane spreading resonances and PDN impedance.",
    ].join(" "),
    [
      "BGA/SMD pads use parallel-plate area capacitance;",
      "routed breakout wire R/L remains distributed. Pad fringing and current crowding are omitted.",
    ].join(" "),
  )
  return output
}
