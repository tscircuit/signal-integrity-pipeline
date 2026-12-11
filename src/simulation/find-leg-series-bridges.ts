import type { PassiveBridge, SourcePortId } from "../board"
import { buildConnectionGraph } from "./connections/build-connection-graph"
import type { ConnectionGraph } from "./connections/connection-graph"
import { findConnectionPath } from "./connections/find-connection-path"
import type { SourceContactId } from "./connections/source-contact-id"
import type { WireOrPassive } from "./receiver-paths-shared"

/** Find series bridge evidence without traversing the opposite leg's wire backbone. */
export function findLegSeriesBridges({
  sourcePortIds,
  oppositeSourcePortIds,
  wireGraph,
  connections,
}: {
  sourcePortIds: readonly SourcePortId[]
  oppositeSourcePortIds: readonly SourcePortId[]
  wireGraph: ConnectionGraph<SourceContactId, PassiveBridge | null>
  connections: readonly WireOrPassive[]
}): ReadonlySet<PassiveBridge> {
  const [oppositeDriver, ...oppositeReceivers] = oppositeSourcePortIds
  const oppositeWires = new Set(
    oppositeReceivers.flatMap(
      (toVertexId) =>
        findConnectionPath({
          graph: wireGraph,
          fromVertexId: oppositeDriver,
          toVertexId,
        }) ?? [],
    ),
  )
  const oppositePorts = new Set<SourceContactId>(oppositeSourcePortIds)
  const graph = buildConnectionGraph(
    connections.filter(
      (connection) =>
        !oppositePorts.has(connection.fromVertexId) &&
        !oppositePorts.has(connection.toVertexId) &&
        !oppositeWires.has(connection),
    ),
  )
  const [fromVertexId, ...receivers] = sourcePortIds
  return new Set(
    receivers.flatMap((toVertexId) =>
      (findConnectionPath({ graph, fromVertexId, toVertexId }) ?? []).flatMap(
        ({ evidence }) => {
          if (evidence) return [evidence]
          return []
        },
      ),
    ),
  )
}
