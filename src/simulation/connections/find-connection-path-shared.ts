import type { Connection } from "./connection"

/** Ordered connections traversed between two vertices. */
type ConnectionPath<VertexId, Evidence> = Connection<VertexId, Evidence>[]

export type { ConnectionPath }
