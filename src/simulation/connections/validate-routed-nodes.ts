import type { SimulationPcbDriverReceiverChannel } from "../../board"
import type { Channel, Contact } from "../../model"
import { connectTraces } from "../trace-connections"
import type { CircuitNodes } from "../types"
import { findConnectionBridges } from "./find-connection-bridges"
import { groupConnectedVertices } from "./group-connected-vertices"
import type { ReceiverGraphs } from "./receiver-graphs"
import { validateChannelBridge } from "./validate-channel-bridge"
import { validateDifferentialLegs } from "./validate-differential-legs"
import { validateReceiverPaths } from "./validate-receiver-paths"
import { validateSingleEndedGround } from "./validate-single-ended-ground"
import { validateTraceContacts } from "./validate-trace-contacts"

/** Validate trace contacts, receiver paths and passive boundaries. */
/** @internal */
export function validateRoutedNodes({
  traceContacts,
  receiverPaths,
  graphs,
  channels,
  node,
  hasImplicitTraceContacts,
}: {
  traceContacts: readonly Contact[]
  receiverPaths: readonly Channel[]
  graphs: ReceiverGraphs
  channels: readonly SimulationPcbDriverReceiverChannel[]
  node: CircuitNodes["node"]
  hasImplicitTraceContacts: boolean
}): void {
  validateTraceContacts({ traceContacts, node, hasImplicitTraceContacts })
  const connections = connectTraces({ traceContacts, getVertexId: node })
  const legGroups = groupConnectedVertices(
    connections.map(({ fromVertexId, toVertexId }) => [
      fromVertexId,
      toVertexId,
    ]),
  )
  validateDifferentialLegs({ channels, node, legGroups, graphs })
  validateReceiverPaths({ receiverPaths, node })
  validateSingleEndedGround({ channels, node })
  const bridges = findConnectionBridges(graphs.ideal)
  const connection = graphs.channelConnections.find(
    (edge) => !bridges.has(edge),
  )
  if (connection)
    validateChannelBridge({
      graph: graphs.ideal,
      physicalGraph: graphs.physical,
      connection,
    })
}
