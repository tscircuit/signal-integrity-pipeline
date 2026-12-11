import type { Contact } from "../model"
import type { ConnectionGraph } from "./connections/connection-graph"
import { findConnectionPath } from "./connections/find-connection-path"
import type { IdealGroups } from "./connections/ideal-groups"
import type { SourceContactId } from "./connections/source-contact-id"
import type { TraceConnection } from "./trace-connections"

/** Find the traces between the net’s attachments. */
export function findConnectingTraces({
  traceGraph,
  contacts,
  traceGroups,
}: {
  traceGroups: IdealGroups
  traceGraph: ConnectionGraph<SourceContactId, Contact>
  contacts: ReadonlySet<SourceContactId>
}): TraceConnection<SourceContactId>[] {
  const contactsByTraceGroupId = new Map<SourceContactId, SourceContactId>()
  const traceConnections = new Set<TraceConnection<SourceContactId>>()
  for (const toVertexId of contacts) {
    const traceGroupId = traceGroups.get(toVertexId)!
    const fromVertexId = contactsByTraceGroupId.get(traceGroupId)
    if (fromVertexId === undefined) {
      contactsByTraceGroupId.set(traceGroupId, toVertexId)
      continue
    }
    for (const connection of findConnectionPath({
      graph: traceGraph,
      fromVertexId,
      toVertexId,
    })!)
      traceConnections.add(connection)
  }
  return [...traceConnections]
}
