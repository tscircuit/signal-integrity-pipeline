import type { SourceTrace } from "circuit-json"
import type { SourcePortId } from "../board"
import type { Contact } from "../model"
import { compareNames } from "./signal-names"

/** Orient the selected trace from its driver when only one end is driven. */
export function orientTraceContacts({
  trace,
  driven,
}: {
  trace: SourceTrace
  driven: ReadonlySet<SourcePortId>
}): Contact {
  const ordered = trace.connected_source_port_ids.toSorted((a, b) =>
    compareNames({ a, b }),
  )
  if (driven.has(ordered[1]) && !driven.has(ordered[0])) ordered.reverse()
  const [fromSourcePortId, toSourcePortId] = ordered
  return {
    fromSourcePortId,
    toSourcePortId,
    sourceTraceId: trace.source_trace_id,
  }
}
