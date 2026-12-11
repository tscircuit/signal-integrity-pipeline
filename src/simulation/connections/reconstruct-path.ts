import type { Connection } from "./connection"
import type { ConnectionPath } from "./find-connection-path-shared"
import { getOppositeVertexId } from "./get-opposite-vertex-id"

/** Follow one predecessor per reached vertex back to the path's first contact. */
export function reconstructPath<VertexId, Evidence>({
  reached,
  toVertexId,
}: {
  reached: ReadonlyMap<VertexId, Connection<VertexId, Evidence> | null>
  toVertexId: VertexId
}): ConnectionPath<VertexId, Evidence> {
  const path: ConnectionPath<VertexId, Evidence> = []
  let currentVertexId = toVertexId
  let connection = reached.get(currentVertexId)
  while (connection) {
    path.push(connection)
    currentVertexId = getOppositeVertexId({
      connection,
      vertexId: currentVertexId,
    })
    connection = reached.get(currentVertexId)
  }
  return path.reverse()
}
