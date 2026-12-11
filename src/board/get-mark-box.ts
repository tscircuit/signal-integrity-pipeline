import { Box } from "@flatten-js/core"
import type { Polygon } from "graphics-debug"
import { getPointBounds } from "./plan/get-point-bounds"

/** Convert the projected bounds of a board mark to a collision box. */
export function getMarkBox(polygon: Polygon): Box | undefined {
  const bounds = getPointBounds(polygon.points)
  if (bounds === undefined) return
  const halfStrokeMm = (polygon.strokeWidth || 0) / 2
  return new Box(
    bounds.minX - halfStrokeMm,
    bounds.minY - halfStrokeMm,
    bounds.maxX + halfStrokeMm,
    bounds.maxY + halfStrokeMm,
  )
}
