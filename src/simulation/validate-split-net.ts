import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import { findConnectedNetworks } from "circuit-json-to-connectivity-map"
import { failShortedTrace } from "./connections/fail-shorted-trace"
import type { IdealGroups } from "./connections/ideal-groups"
import type { SourceContactId } from "./connections/source-contact-id"
import { fail } from "./diagnostics"
import type { SplitSourceNetIds } from "./ideal-connectivity-shared"
import type { TraceConnection } from "./trace-connections"

/** Require every binding of a split net to refer to the same linear routed path. */
export function validateSplitNet({
  db,
  sourceNetIds,
  traceConnections,
  explicitGroups,
}: {
  db: CircuitJsonUtilObjects
  sourceNetIds: SplitSourceNetIds
  traceConnections: readonly TraceConnection<SourceContactId>[]
  explicitGroups: IdealGroups
}): void {
  const [{ evidence: contacts }] = traceConnections
  if (
    db.source_net
      .list()
      .some((net) => sourceNetIds.has(net.source_net_id) && net.is_ground)
  )
    failShortedTrace({ contacts, reason: "are bound to ground" })
  const degrees = new Map<SourceContactId, number>()
  const pairs = traceConnections.map(({ fromVertexId, toVertexId }) => [
    fromVertexId,
    toVertexId,
  ])
  for (const idealGroupId of pairs.flat())
    degrees.set(idealGroupId, (degrees.get(idealGroupId) ?? 0) + 1)
  const attached = db.source_trace
    .list()
    .filter((trace) =>
      trace.connected_source_net_ids?.some((id) => sourceNetIds.has(id)),
    )
  for (const trace of attached) {
    const nets = trace.connected_source_net_ids ?? []
    if (
      nets.some((id) => !sourceNetIds.has(id)) ||
      (trace.connected_source_port_ids.length > 0 && nets.length !== 1)
    )
      fail(
        "channel_net",
        `${contacts.sourceTraceId}: shared channel net has additional net bindings; select explicit endpoints`,
      )
  }
  if (
    Object.keys(findConnectedNetworks(pairs)).length !== 1 ||
    pairs.length !== degrees.size - 1 ||
    [...degrees.values()].some((degree) => degree > 2) ||
    attached.some((trace) =>
      trace.connected_source_port_ids.some(
        (id) => !degrees.has(explicitGroups.get(id) ?? id),
      ),
    )
  )
    fail(
      "channel_fanout",
      `${contacts.sourceTraceId}: shared channel net has additional ports; bind loads to an explicit endpoint`,
      {
        hint: "A shared channel net has additional ports. Bind loads to an explicit endpoint.",
      },
    )
}
