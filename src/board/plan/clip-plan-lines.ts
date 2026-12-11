import type { Box } from "@flatten-js/core"
import type { Line } from "graphics-debug"
import { clipPlanSegment } from "./clip-plan-segment"

/** Clip strokes to the window using their actual segments. */
/** @internal */
export function clipPlanLines<Mark extends Line>({
  lines,
  crop,
}: {
  lines: Mark[]
  crop?: Box
}): Mark[] {
  if (!crop) return lines
  return lines.flatMap((line) =>
    line.points.slice(1).flatMap((end, index) => {
      const points = clipPlanSegment({ start: line.points[index], end, crop })
      if (points.length < 2) return []
      return [{ ...line, points }]
    }),
  )
}
