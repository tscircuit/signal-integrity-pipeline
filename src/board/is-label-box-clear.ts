import { Box } from "@flatten-js/core"
import type { LabelClearance } from "./plan-labels-shared"

/** Check the label box against marks and the full width of nearby strokes. */
export function isLabelBoxClear({
  box,
  clearance,
}: {
  box: Box
  clearance: LabelClearance
}): boolean {
  const { obstacles, strokes } = clearance
  if (obstacles.some((obstacle) => !box.not_intersect(obstacle))) return false
  return strokes.every(({ segment, clearanceMm }) => {
    const padded = new Box(
      box.xmin - clearanceMm,
      box.ymin - clearanceMm,
      box.xmax + clearanceMm,
      box.ymax + clearanceMm,
    )
    return (
      padded.not_intersect(segment.box) ||
      (!padded.contains(segment.start) &&
        !padded.contains(segment.end) &&
        segment.intersect(padded).length === 0)
    )
  })
}
