import type { PcbTrace, PcbTraceRoutePointWire } from "circuit-json"

/** The route end that no port claims: the end a port-to-net trace leaves on the net. */
export function netEnd(trace: PcbTrace): PcbTraceRoutePointWire | undefined {
  const [first] = trace.route
  let end = first
  if (first.route_type === "wire" && first.start_pcb_port_id !== undefined)
    end = trace.route[trace.route.length - 1]
  if (end.route_type !== "wire") return undefined
  return end
}
