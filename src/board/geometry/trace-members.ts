import type { SourceTrace } from "circuit-json"
import { getTraceMembers } from "../connectivity/get-trace-members"
import type { SourceConnectionGroup } from "../connectivity/source-connection-group"
import type { SourceTraceId } from "../ids"

/** Ports and nets associated with routing stay independent of spatial proximity. */
export function traceMembers({
  id,
  sources,
}: {
  id: SourceTraceId | undefined
  sources: Map<SourceTraceId, SourceTrace>
}): SourceConnectionGroup {
  if (!id) return []
  const trace = sources.get(id)
  if (!trace) return []
  return getTraceMembers(trace)
}
