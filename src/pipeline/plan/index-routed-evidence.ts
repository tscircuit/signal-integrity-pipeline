import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { SourcePortId, SourceTraceId } from "../../board"
import type { PlanPath } from "./visual"
import type { RoutedEvidence } from "./visual-shared"

/** Index already routed copper even when the simulation plan fails. */
export function indexRoutedEvidence({
  db,
  paths,
}: {
  db: CircuitJsonUtilObjects
  paths: readonly PlanPath[]
}): RoutedEvidence {
  const routedSourceTraceIds = new Set(
    db.pcb_trace.list().map(({ source_trace_id }) => source_trace_id),
  )
  const pathSourcePortIds = new Set(
    paths.flatMap(({ fromSourcePortId, toSourcePortId }) => [
      fromSourcePortId,
      toSourcePortId,
    ]),
  )
  const existingSourceTraceIds = new Set<SourceTraceId>()
  const partiallyRoutedSourcePortIds = new Set<SourcePortId>()
  for (const trace of db.source_trace.list()) {
    const {
      source_trace_id: sourceTraceId,
      connected_source_port_ids: sourcePortIds,
    } = trace
    if (!routedSourceTraceIds.has(sourceTraceId)) continue
    for (const sourcePortId of sourcePortIds)
      partiallyRoutedSourcePortIds.add(sourcePortId)
    if (
      sourcePortIds.some((sourcePortId) => pathSourcePortIds.has(sourcePortId))
    )
      existingSourceTraceIds.add(sourceTraceId)
  }
  return { existingSourceTraceIds, partiallyRoutedSourcePortIds }
}
