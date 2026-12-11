import type { Point as PlanarPoint, Polygon } from "@flatten-js/core"
import { COPPER_TOLERANCE_MM } from "./topology-copper-shared"

/** Compare the occupied outline on either side of a possible copper contact. */
export function outlineContact({
  a,
  b,
}: {
  a: Polygon
  b: Polygon
}): PlanarPoint[] {
  const points = [
    ...a.intersect(b),
    ...a.vertices.filter((point) => b.contains(point)),
    ...b.vertices.filter((point) => a.contains(point)),
  ]
  if (points.length) return points
  const [distance, nearest] = a.distanceTo(b)
  if (distance > COPPER_TOLERANCE_MM) return []
  return [nearest.start, nearest.end]
}
