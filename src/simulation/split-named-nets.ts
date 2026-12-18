import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { SourceTrace } from "circuit-json"
import type { SourceNetId } from "../board"
import type { Contact } from "../model"
import { buildConnectionGraph } from "./connections/build-connection-graph"
import { buildPhysicalTraceGraph } from "./connections/build-physical-trace-graph"
import { findConnectionBridges } from "./connections/find-connection-bridges"
import { getIdealGroupId } from "./connections/get-ideal-group-id"
import { groupConnectedVertices } from "./connections/group-connected-vertices"
import type { IdealGroups } from "./connections/ideal-groups"
import type { SourceContactId } from "./connections/source-contact-id"
import { validateChannelBridge } from "./connections/validate-channel-bridge"
import { findConnectingTraces } from "./find-connecting-traces"
import type { SplitSourceNetIds } from "./ideal-connectivity-shared"
import { connectTraces } from "./trace-connections"
import { validateSplitNet } from "./validate-split-net"

/** Identify the redundant net labels on a linear routed path. */
export function splitNamedNets({
  db,
  ideal,
  explicitGroups,
  traceContacts,
}: {
  db: CircuitJsonUtilObjects
  ideal: readonly SourceTrace[]
  explicitGroups: IdealGroups
  traceContacts: readonly Contact[]
}): SplitSourceNetIds {
  const traceConnectionsByIdealGroup = connectTraces({
    traceContacts,
    getVertexId: (sourcePortId) =>
      getIdealGroupId({ groups: explicitGroups, sourcePortId }),
  })
  const traceGraph = buildConnectionGraph(traceConnectionsByIdealGroup)
  const bridges = findConnectionBridges(traceGraph)
  const traceGroups = groupConnectedVertices(
    traceConnectionsByIdealGroup.map(({ fromVertexId, toVertexId }) => [
      fromVertexId,
      toVertexId,
    ]),
  )
  const physicalGraph = buildPhysicalTraceGraph(traceContacts)
  const netGroups = groupConnectedVertices(
    ideal
      .filter((trace) => !trace.connected_source_port_ids.length)
      .map((trace) => [...(trace.connected_source_net_ids ?? [])]),
  )
  const portsByNet = new Map<SourceNetId, Set<SourceContactId>>()
  // Routed port-to-net traces bind their port to the net like unrouted ones.
  for (const trace of db.source_trace.list()) {
    const [sourcePortId] = trace.connected_source_port_ids
    if (sourcePortId === undefined) continue
    const contact = getIdealGroupId({ groups: explicitGroups, sourcePortId })
    if (!traceGroups.has(contact)) continue
    for (const sourceNetId of trace.connected_source_net_ids ?? []) {
      const net = netGroups.get(sourceNetId) ?? sourceNetId
      const contacts = portsByNet.get(net) ?? new Set<SourceContactId>()
      contacts.add(contact)
      portsByNet.set(net, contacts)
    }
  }
  const splitNets = new Set<SourceNetId>()
  for (const [net, contacts] of portsByNet) {
    const namedTraceConnections = findConnectingTraces({
      traceGraph,
      traceGroups,
      contacts,
    })
    const connection = namedTraceConnections.find((edge) => !bridges.has(edge))
    if (connection)
      validateChannelBridge({ graph: traceGraph, connection, physicalGraph })
    if (!namedTraceConnections.length) continue
    const sourceNetIds = new Set([
      net,
      ...[...netGroups].flatMap(([id, group]) => {
        if (group === net) return [id]
        return []
      }),
    ])
    validateSplitNet({
      db,
      sourceNetIds,
      traceConnections: namedTraceConnections,
      explicitGroups,
    })
    for (const id of sourceNetIds) splitNets.add(id)
  }
  return splitNets
}
