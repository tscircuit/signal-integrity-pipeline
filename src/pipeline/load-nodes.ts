import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import {
  getSourcePortConnectivityMapFromCircuitJson,
  type SourcePortId,
  sourceNetMembers,
} from "../board"
import type { InspectedPin } from "../buffers"
import type { Scope } from "../model"
import { voltageSourceTerminals } from "../simulation"
import { routedLoadTraceIds } from "./routed-load-trace-ids"
import type { LoadNodeIds } from "./signal-loads-shared"

/** Find nodes that exist independently of the passive loads. */
export function loadNodes({
  db,
  copperScope,
  pins,
}: {
  db: CircuitJsonUtilObjects
  copperScope: Scope
  pins: Map<SourcePortId, InspectedPin>
}): LoadNodeIds {
  const routed = routedLoadTraceIds({
    pcbTraces: db.pcb_trace.list(),
    copperScope,
  })
  const traces = db.source_trace.list()
  const ideal = getSourcePortConnectivityMapFromCircuitJson(
    traces.filter((trace) => !routed.has(trace.source_trace_id)),
  )
  const routeTerminals = traces
    .filter((trace) => routed.has(trace.source_trace_id))
    .flatMap((trace) => [
      ...trace.connected_source_port_ids,
      ...(trace.connected_source_net_ids || []),
    ])
  const bufferTerminals = [...pins.values()].flatMap((pin) => [
    pin.port,
    ...Object.values(pin.references),
  ])
  const sourceTerminals = db.simulation_voltage_source
    .list()
    .flatMap(voltageSourceTerminals)
  const nodes: LoadNodeIds = new Set()
  for (const terminal of [
    ...routeTerminals,
    ...bufferTerminals,
    ...sourceTerminals,
  ]) {
    if (terminal === undefined) continue
    for (const id of sourceNetMembers({
      connectivity: ideal,
      memberId: terminal,
    }))
      nodes.add(id)
  }
  return nodes
}
