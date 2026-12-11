import { type Box, Point as CopperPoint, Segment } from "@flatten-js/core"
import type { Point } from "graphics-debug"

/** Clip a segment to the display bounds while retaining its direction. */
export function clipPlanSegment({
  start,
  end,
  crop,
}: {
  start: Point
  end: Point
  crop: Box
}): Point[] {
  const segment = new Segment(
    new CopperPoint(start.x, start.y),
    new CopperPoint(end.x, end.y),
  )
  const points: Point[] = segment.intersect(crop)
  if (crop.contains(segment.start)) points.push(start)
  if (crop.contains(segment.end)) points.push(end)
  points.sort(
    (a, b) =>
      Math.hypot(a.x - start.x, a.y - start.y) -
      Math.hypot(b.x - start.x, b.y - start.y),
  )
  const first = points[0]
  const last = points.at(-1)
  if (!first || !last || (first.x === last.x && first.y === last.y)) return []
  return [first, last]
}
