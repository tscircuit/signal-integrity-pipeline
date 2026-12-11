import type { ConnectivityMap } from "./connectivity"
import { getTraceMembers } from "./connectivity/get-trace-members"
import { sourceNetMembers } from "./connectivity/source-net-members"
import type { SourceTrace } from "./schema"

/** A stable identifier shared by traces attached to the same electrical net. */
export function getTraceNetKey({
  sourceTrace,
  connectivity,
}: {
  sourceTrace: SourceTrace
  connectivity: ConnectivityMap
}): string {
  const [sourceMemberId] = getTraceMembers(sourceTrace)
  if (sourceMemberId === undefined) return sourceTrace.source_trace_id
  return [
    ...sourceNetMembers({ connectivity, memberId: sourceMemberId }),
  ].sort()[0]
}
