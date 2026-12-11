import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import { type PassiveBridge, type SourceNetId, sourcePinTies } from "../board"
import type { Contact } from "../model"
import { groupConnectedVertices } from "./connections/group-connected-vertices"
import type { IdealGroups } from "./connections/ideal-groups"
import type { SourceContactId } from "./connections/source-contact-id"
import { splitNamedNets } from "./split-named-nets"

/** The ideal partition and the named nets which now span multiple nodes. */
export interface IdealConnectivity {
  groups: IdealGroups
  splitNets: ReadonlySet<SourceNetId>
  wireConnections: SourceContactId[][]
}

/** Join source traces, internal pin ties and selected shorts, with routed copper removed. */
export function resolveIdealConnectivity({
  db,
  traceContacts,
  passiveShorts,
}: {
  db: CircuitJsonUtilObjects
  traceContacts: readonly Contact[]
  passiveShorts: readonly PassiveBridge[]
}): IdealConnectivity {
  const extracted = new Set(
    traceContacts.map((contacts) => contacts.sourceTraceId),
  )
  const ideal = db.source_trace
    .list()
    .filter((trace) => !extracted.has(trace.source_trace_id))
  const pinTies = [...sourcePinTies(db), ...passiveShorts]
  const explicitGroups = groupConnectedVertices([
    ...ideal.map((trace) => [...trace.connected_source_port_ids]),
    ...pinTies,
  ])
  const splitNets = splitNamedNets({ db, traceContacts, ideal, explicitGroups })
  const wireConnections = [
    ...ideal.map((trace) => [
      ...trace.connected_source_port_ids,
      ...(trace.connected_source_net_ids ?? []).filter(
        (id) => !splitNets.has(id),
      ),
    ]),
    ...pinTies,
  ]
  return {
    groups: groupConnectedVertices(wireConnections),
    splitNets,
    wireConnections,
  }
}
