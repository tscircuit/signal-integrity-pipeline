import type { Connection } from "./connection"
import type { ConnectionGraph } from "./connection-graph"
import type { ConnectionPath } from "./find-connection-path-shared"
import { getOppositeVertexId } from "./get-opposite-vertex-id"
import { reconstructPath } from "./reconstruct-path"

/** Find the shortest path in the selected connection graph. */
export function findConnectionPath<VertexId, Evidence>({
  graph,
  fromVertexId,
  toVertexId,
  omitted,
}: {
  graph: ConnectionGraph<VertexId, Evidence>
  fromVertexId: VertexId
  toVertexId: VertexId
  omitted?: Connection<VertexId, Evidence>
}): ConnectionPath<VertexId, Evidence> | undefined {
  const reached = new Map<VertexId, Connection<VertexId, Evidence> | null>([
    [fromVertexId, null],
  ])
  for (const vertexId of reached.keys()) {
    if (vertexId === toVertexId) return reconstructPath({ reached, toVertexId })
    for (const connection of graph.get(vertexId) ?? []) {
      if (connection === omitted) continue
      const nextVertexId = getOppositeVertexId({ connection, vertexId })
      if (!reached.has(nextVertexId)) reached.set(nextVertexId, connection)
    }
  }
}
