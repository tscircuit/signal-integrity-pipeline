import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { SourcePortId } from "../board"
import type { Contact } from "../model"
import type { BranchTrace } from "./branch-trace"
import { orientTraceContacts } from "./orient-trace-contacts"
import { resolveTraceLanding } from "./resolve-trace-landing"

/** The contact a landed branch adds, or nothing while its landing is not yet a contact. */
export function landBranch({
  db,
  branch,
  contacts,
  driven,
}: {
  db: CircuitJsonUtilObjects
  branch: BranchTrace
  contacts: readonly Contact[]
  driven: ReadonlySet<SourcePortId>
}): Contact | undefined {
  const landing = resolveTraceLanding({
    db,
    pcbTrace: branch.pcbTrace,
    landedTraceIds: new Set(contacts.map(({ sourceTraceId }) => sourceTraceId)),
  })
  if (!landing) return undefined
  const [port] = branch.sourceTrace.connected_source_port_ids
  let junction: SourcePortId | undefined
  if (landing.kind === "port") junction = landing.sourcePortId
  else
    junction = contacts.find(
      ({ sourceTraceId }) => sourceTraceId === landing.sourceTraceId,
    )?.toSourcePortId
  if (junction === undefined) return undefined
  return orientTraceContacts({
    sourceTraceId: branch.sourceTrace.source_trace_id,
    sourcePortIds: [port, junction],
    driven,
  })
}
