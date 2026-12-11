import type { LayerRef } from "circuit-json"
import type { WireEnd } from "./topology-copper-shared"

/** Read a via's approached layer or the wire layer at a route point. */
export function routeLayer({
  point,
  side,
}: {
  point: WireEnd
  side: "from_layer" | "to_layer"
}): LayerRef {
  if (point.route_type === "via") return point[side]
  return point.layer
}
