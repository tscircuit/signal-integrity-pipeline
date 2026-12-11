import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import {
  endpointPorts,
  type SimulationPcbDriverReceiverChannel,
  sourceNetMembers,
} from "../board"
import type { SignalTopology } from "./signal-topology"
import type { SelectedCopper } from "./validate-signal-graph-shared"

/** Select ports and traces on the drivers' signal nets without admitting rail copper. */
export function selectCopper({
  db,
  topology,
  driverReceiverChannels,
}: {
  db: CircuitJsonUtilObjects
  topology: SignalTopology
  driverReceiverChannels: readonly SimulationPcbDriverReceiverChannel[]
}): SelectedCopper {
  const { connectivity, rails } = topology
  const selected = new Set(
    driverReceiverChannels.flatMap(({ driver }) =>
      endpointPorts(driver).flatMap((memberId) => [
        ...sourceNetMembers({ connectivity, memberId }),
      ]),
    ),
  )
  const traceIds = new Set(
    db.source_trace
      .list()
      .filter((record) => {
        const ids = record.connected_source_port_ids.slice()
        if (record.connected_source_net_ids)
          ids.push(...record.connected_source_net_ids)
        return (
          ids.some((id) => selected.has(id)) && !ids.some((id) => rails.has(id))
        )
      })
      .map((trace) => trace.source_trace_id),
  )
  const traces = db.pcb_trace
    .list()
    .filter(
      ({ source_trace_id }) =>
        source_trace_id !== undefined && traceIds.has(source_trace_id),
    )
  const ports = db.pcb_port
    .list()
    .filter(
      (port) =>
        selected.has(port.source_port_id) && !rails.has(port.source_port_id),
    )
  return { selected, traceIds, traces, ports }
}
