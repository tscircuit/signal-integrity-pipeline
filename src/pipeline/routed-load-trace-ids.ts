import type { PcbTrace } from "circuit-json"
import type { Scope } from "../model"
import type { RoutedLoadTraceIds } from "./signal-loads-shared"

/** Identify scoped nonrail routes whose copper creates separate terminals. */
export function routedLoadTraceIds({
  pcbTraces,
  copperScope,
}: {
  pcbTraces: readonly PcbTrace[]
  copperScope: Scope
}): RoutedLoadTraceIds {
  const scoped = new Set(copperScope.extractedPcbTraceIds)
  const railTraces = new Set(copperScope.nearbyRailPcbTraceIds)
  return new Set(
    pcbTraces
      .filter(
        (trace) =>
          scoped.has(trace.pcb_trace_id) && !railTraces.has(trace.pcb_trace_id),
      )
      .map((trace) => trace.source_trace_id),
  )
}
