import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { PcbTrace } from "circuit-json"
import { type SourceTraceId, wireEndKey } from "../board"
import { netEnd } from "./net-end"
import type { TraceLanding } from "./trace-landing"

/** Find the pad, or the route point of a landed trace, that the net end touches. */
export function resolveTraceLanding({
  db,
  pcbTrace,
  landedTraceIds,
}: {
  db: CircuitJsonUtilObjects
  pcbTrace: PcbTrace
  landedTraceIds: ReadonlySet<SourceTraceId>
}): TraceLanding | undefined {
  const end = netEnd(pcbTrace)
  if (!end) return undefined
  // The SPICE netlist joins copper by this key, so a landing found here is a shared node.
  const key = wireEndKey({ point: [end.x, end.y], layer: end.layer })
  const pad = db.pcb_port
    .list()
    .find(
      (port) =>
        port.layers.includes(end.layer) &&
        wireEndKey({ point: [port.x, port.y], layer: end.layer }) === key,
    )
  if (pad) {
    const { source_port_id: sourcePortId } = pad
    return { kind: "port", sourcePortId }
  }
  const touched = db.pcb_trace
    .list()
    .find(
      (trace) =>
        trace.pcb_trace_id !== pcbTrace.pcb_trace_id &&
        trace.source_trace_id !== undefined &&
        landedTraceIds.has(trace.source_trace_id) &&
        trace.route.some(
          (point) =>
            point.route_type === "wire" &&
            wireEndKey({ point: [point.x, point.y], layer: point.layer }) ===
              key,
        ),
    )
  if (touched?.source_trace_id === undefined) return undefined
  return { kind: "trace", sourceTraceId: touched.source_trace_id }
}
