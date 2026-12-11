import type { TraceWire } from "./copper-geometry-types"
import type { RoutedPoint } from "./geometry/types"

/** A route point's copper layer on the requested side of travel. */
export function getRouteLayer({
  point,
  side,
}: {
  point: RoutedPoint
  side: "from_layer" | "to_layer"
}): TraceWire["layer"] {
  if (point.route_type === "via") return point[side]
  return point.layer
}
