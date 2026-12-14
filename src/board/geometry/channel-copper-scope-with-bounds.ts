import { cju, getPourPolygon } from "@tscircuit/circuit-json-util"
import type { SourceTrace } from "circuit-json"
import type { Scope } from "../../model"
import { passiveBridges } from "../connectivity/passive-bridges"
import type { SourceConnectionGroup } from "../connectivity/source-connection-group"
import { fail } from "../diagnostics"
import type {
  PcbPortId,
  PcbTraceId,
  PcbViaId,
  SourceNetId,
  SourcePortId,
  SourceTraceId,
} from "../ids"
import type { CircuitJson } from "../schema"
import { boardDiagonal } from "./board-diagonal"
import { type CopperBox, copperBox } from "./copper-box"
import { copperLayers } from "./copper-layers"
import type { CopperScopeOptions } from "./copper-scope-options"
import { expandedSourceIds } from "./expanded-source-ids"
import { isNearby } from "./is-nearby"
import { type Pad, padBox } from "./pad-box"
import { getChannelCopperBounds } from "./scope-bounds"
import { traceBoxes } from "./trace-boxes"
import { traceMembers } from "./trace-members"
import { viaBox } from "./via-box"
import { viaMembers } from "./via-members"

/** Scope result and the channel's occupied bounds used by its proximity screen. */
interface CopperScopeWithBounds {
  scope: Scope
  channelBoxes: CopperBox[]
}

/** A signal pour that contributes channel bounds or admits a nearby net. */
interface ScopedPour {
  net: SourceNetId
  box: CopperBox
}

/**
 * Board-world XY is in mm (+X right, +Y top). Layers run top to bottom.
 * Conservative bounding boxes admit copper on the same or adjacent layers
 * within the caller's XY distance. The scope includes these signal nets in full.
 * The channel source IDs include both sides of each series passive.
 * Return and supply traces stay local. Reference barrels remain eligible board-wide.
 * Copper without a net association is ignored, including unlinked vias, traces
 * without a source trace and pours without a source net.
 * The cap is not an electromagnetic error bound.
 */
export function channelCopperScopeWithBounds({
  circuit,
  connectivity,
  channelSourceIds,
  referenceSourceIds,
  railSourceIds,
  distanceMm,
}: CopperScopeOptions): CopperScopeWithBounds {
  const db = cju([...circuit])
  const board = db.pcb_board.getWhere({})!
  const nearbyGapMm = distanceMm ?? boardDiagonal(board)
  if (!Number.isFinite(nearbyGapMm) || nearbyGapMm < 0) {
    fail(
      "simulation_scope",
      "Copper scope distance must be finite and non-negative",
    )
  }
  const boardLayers = copperLayers(board)
  const blindViasAllowed = board.allow_blind_and_buried_vias === true
  const traces = db.pcb_trace.list()
  const vias = db.pcb_via.list()
  const pours = db.pcb_copper_pour.list()
  const pcbPorts = db.pcb_port.list()
  const sourcePortIdByPcbPortId = new Map<PcbPortId, SourcePortId>(
    pcbPorts.map((pcbPort) => [pcbPort.pcb_port_id, pcbPort.source_port_id]),
  )
  const padRecords = new Set<CircuitJson[number]>([
    ...db.pcb_smtpad.list(),
    ...db.pcb_plated_hole.list(),
  ])
  // Preserve the order of interleaved pads when adding their nets.
  const pads = circuit.filter((record): record is Pad => padRecords.has(record))
  const sourceTraces = db.source_trace.list()
  const sources = new Map<SourceTraceId, SourceTrace>(
    sourceTraces.map((trace) => [trace.source_trace_id, trace]),
  )
  const traceSources = new Map(
    traces.map((trace) => [trace.pcb_trace_id, trace.source_trace_id]),
  )
  const associations = { sources, traceSources }
  const boxes = new Map(
    traces.map((trace) => traceBoxes({ trace, boardLayers })),
  )
  const referenceAndRailSourceIds = new Set([
    ...railSourceIds,
    ...referenceSourceIds,
  ])
  const signalPours = pours.flatMap((pour): ScopedPour[] => {
    const net = pour.source_net_id
    if (!net || referenceAndRailSourceIds.has(net)) return []
    const box = copperBox({
      xy: getPourPolygon(pour).box,
      occupiedLayers: [pour.layer],
      boardLayers,
    })
    return [{ net, box }]
  })
  const channelTraces = traces.filter((trace) => {
    return traceMembers({ id: trace.source_trace_id, sources }).some((id) =>
      channelSourceIds.has(id),
    )
  })
  const channelBoxes = channelTraces.flatMap(
    (trace) => boxes.get(trace.pcb_trace_id)!,
  )
  for (const pad of pads) {
    if (pad.pcb_port_id === undefined) continue
    const sourcePortId = sourcePortIdByPcbPortId.get(pad.pcb_port_id)
    if (sourcePortId === undefined || !channelSourceIds.has(sourcePortId))
      continue
    channelBoxes.push(padBox({ pad, boardLayers }))
  }
  for (const via of vias) {
    if (
      !viaMembers({ via, associations }).some((id) => channelSourceIds.has(id))
    )
      continue
    channelBoxes.push(viaBox({ via, boardLayers, blindViasAllowed }))
  }
  for (const { net, box } of signalPours) {
    if (channelSourceIds.has(net)) channelBoxes.push(box)
  }
  const proximity = { channelBoxes, nearbyGapMm }
  const nearbySourceIds: SourceConnectionGroup = []
  const nearbyRailPcbTraceIds = new Set<PcbTraceId>()
  const nearbyRailPcbViaIds = new Set<PcbViaId>()
  for (const trace of traces) {
    if (
      !boxes
        .get(trace.pcb_trace_id)!
        .some((box) => isNearby({ candidate: box, proximity }))
    )
      continue
    const ids = traceMembers({ id: trace.source_trace_id, sources })
    if (ids.some((id) => referenceAndRailSourceIds.has(id))) {
      nearbyRailPcbTraceIds.add(trace.pcb_trace_id)
      continue
    }
    for (const id of ids) nearbySourceIds.push(id)
  }
  for (const via of vias) {
    if (
      !isNearby({
        candidate: viaBox({ via, boardLayers, blindViasAllowed }),
        proximity,
      })
    )
      continue
    const ids = viaMembers({ via, associations })
    if (ids.some((id) => referenceAndRailSourceIds.has(id))) {
      nearbyRailPcbViaIds.add(via.pcb_via_id)
      continue
    }
    for (const id of ids) nearbySourceIds.push(id)
  }
  for (const pad of pads) {
    if (pad.pcb_port_id === undefined) continue
    const sourcePortId = sourcePortIdByPcbPortId.get(pad.pcb_port_id)
    if (
      sourcePortId === undefined ||
      referenceAndRailSourceIds.has(sourcePortId) ||
      !isNearby({ candidate: padBox({ pad, boardLayers }), proximity })
    )
      continue
    nearbySourceIds.push(sourcePortId)
  }
  for (const { net, box } of signalPours) {
    if (isNearby({ candidate: box, proximity })) nearbySourceIds.push(net)
  }
  const bridges = passiveBridges({
    circuit,
    excluded: referenceAndRailSourceIds,
  })
  const extractedSourceIds = expandedSourceIds({
    nearbySourceIds,
    channelSourceIds,
    connectivity,
    bridges,
  })
  const extracted = new Set(extractedSourceIds)
  const extractedTraces = traces.filter((trace) => {
    if (nearbyRailPcbTraceIds.has(trace.pcb_trace_id)) return true
    return traceMembers({ id: trace.source_trace_id, sources }).some((id) =>
      extracted.has(id),
    )
  })
  const extractedVias = vias.filter((via) => {
    if (nearbyRailPcbViaIds.has(via.pcb_via_id)) return true
    return viaMembers({ via, associations }).some(
      (id) => extracted.has(id) || referenceSourceIds.has(id),
    )
  })
  return {
    channelBoxes,
    scope: {
      nearbyGapMm,
      channelCopperBounds: getChannelCopperBounds(channelBoxes),
      channelPcbTraceIds: channelTraces.map((trace) => trace.pcb_trace_id),
      extractedPcbTraceIds: extractedTraces.map((trace) => trace.pcb_trace_id),
      extractedPcbViaIds: extractedVias.map((via) => via.pcb_via_id),
      referencePcbCopperPourIds: pours
        .filter(
          (pour) =>
            pour.source_net_id !== undefined &&
            referenceAndRailSourceIds.has(pour.source_net_id),
        )
        .map((pour) => pour.pcb_copper_pour_id),
      nearbyRailPcbTraceIds: [...nearbyRailPcbTraceIds],
      extractedSourceIds,
    },
  }
}
