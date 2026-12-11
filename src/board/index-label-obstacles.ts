import { Point as BoardPoint, Segment } from "@flatten-js/core"
import type { Line } from "graphics-debug"
import { getMarkBox } from "./get-mark-box"
import type { LabelObstacles } from "./plan-labels-shared"
import type { PlanPolygon } from "./plan-visual-types"

/** Index collision geometry before placing any labels. */
export function indexLabelObstacles({
  polygons,
  lines,
}: {
  polygons: readonly PlanPolygon[]
  lines: readonly Line[]
}): LabelObstacles {
  const marks = polygons.flatMap((polygon) => {
    if (polygon.layer === "board" || polygon.layer === "pours") return []
    const bounds = getMarkBox(polygon)
    if (!bounds) return []
    return [{ polygon, bounds }]
  })
  const bodies = marks
    .filter(
      ({ polygon }) => polygon.layer === "parts" || polygon.layer === "bodies",
    )
    .map(({ bounds }) => bounds)
  const obstacles = marks
    .filter(
      ({ polygon }) => polygon.layer !== "parts" && polygon.layer !== "bodies",
    )
    .map(({ bounds }) => bounds)
  const strokes = lines.flatMap(({ points, strokeWidth }) =>
    points.slice(1).map((end, index) => ({
      segment: new Segment(
        new BoardPoint(points[index].x, points[index].y),
        new BoardPoint(end.x, end.y),
      ),
      clearanceMm: (strokeWidth || 0) / 2,
    })),
  )
  return { marks, bodies, obstacles, strokes }
}
