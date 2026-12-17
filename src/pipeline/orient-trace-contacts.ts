import type { SourcePortId, SourceTraceId } from "../board"
import type { Contact } from "../model"
import { compareNames } from "./signal-names"

/** Orient a trace's two ports from its driver when only one end is driven. */
export function orientTraceContacts({
  sourceTraceId,
  sourcePortIds,
  driven,
}: {
  sourceTraceId: SourceTraceId
  sourcePortIds: readonly SourcePortId[]
  driven: ReadonlySet<SourcePortId>
}): Contact {
  const ordered = sourcePortIds.toSorted((a, b) => compareNames({ a, b }))
  if (driven.has(ordered[1]) && !driven.has(ordered[0])) ordered.reverse()
  const [fromSourcePortId, toSourcePortId] = ordered
  return { fromSourcePortId, toSourcePortId, sourceTraceId }
}
