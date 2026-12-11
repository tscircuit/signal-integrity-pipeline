import type { PcbVia } from "circuit-json"
import type { SourceConnectionGroup } from "../connectivity/source-connection-group"
import type { CopperAssociations } from "./channel-copper-scope-with-bounds-shared"
import { traceMembers } from "./trace-members"

/** Native route vias can inherit their electrical association from the PCB trace. */
export function viaMembers({
  via,
  associations,
}: {
  via: PcbVia
  associations: CopperAssociations
}): SourceConnectionGroup {
  const { sources, traceSources } = associations
  let sourceTraceId = via.source_trace_id
  if (sourceTraceId === undefined && via.pcb_trace_id !== undefined)
    sourceTraceId = traceSources.get(via.pcb_trace_id)
  const ids = traceMembers({ id: sourceTraceId, sources })
  if (via.source_net_id) ids.push(via.source_net_id)
  return ids
}
