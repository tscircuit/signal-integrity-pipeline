import type { CopperPoint, TraceWire } from "../board"
import type { RouteLadder } from "./route-ladder"
import type { NearestRouteNode } from "./route-oblique-shared"

/** Nearest existing electrical ladder node; the spatial-error distance is recorded per encounter. */
export function nearestRouteNode({
  wire,
  point,
  wireNodes,
}: {
  wire: TraceWire
  point: Readonly<CopperPoint>
  wireNodes: RouteLadder["wireNodes"]
}): NearestRouteNode {
  const position = point[0] * wire.direction[0] + point[1] * wire.direction[1]
  const nodes = [...wireNodes.get(wire.wireIndex)!]
  const node = nodes.sort(
    (a, b) => Math.abs(a.position - position) - Math.abs(b.position - position),
  )[0]
  return { node: node.node, errorMm: Math.abs(node.position - position) }
}
