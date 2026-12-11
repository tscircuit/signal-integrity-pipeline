import {
  endpointPorts,
  type SimulationPcbDriverReceiverChannel,
} from "../board"
import { getIdealGroupId } from "./connections/get-ideal-group-id"
import { groupConnectedVertices } from "./connections/group-connected-vertices"
import type { IdealGroups } from "./connections/ideal-groups"
import type { ReceiverConnection } from "./connections/receiver-connection"

/** Include passive segments only in components with a channel trace or a declared signal contact. */
export function selectChannelConnections({
  idealConnections,
  channels,
  groups,
}: {
  idealConnections: readonly ReceiverConnection[]
  channels: readonly SimulationPcbDriverReceiverChannel[]
  groups: IdealGroups
}): ReceiverConnection[] {
  const networks = groupConnectedVertices(
    idealConnections.map(({ fromVertexId, toVertexId }) => [
      fromVertexId,
      toVertexId,
    ]),
  )
  const signalGroups = channels.flatMap(({ driver, receivers }) =>
    [driver, ...receivers]
      .flatMap(endpointPorts)
      .map((sourcePortId) => getIdealGroupId({ groups, sourcePortId })),
  )
  const channelNetworks = new Set(
    [
      ...signalGroups,
      ...idealConnections
        .filter(({ evidence }) => evidence.sourceTraceId !== undefined)
        .map(({ fromVertexId }) => fromVertexId),
    ].map((idealGroupId) => networks.get(idealGroupId)),
  )
  return idealConnections.filter(({ fromVertexId }) =>
    channelNetworks.has(networks.get(fromVertexId)),
  )
}
