import { Point as BoardPoint, type Box, Segment } from "@flatten-js/core"
import type { Line } from "graphics-debug"
import type { PlanLabel } from "./plan-labels-shared"

/** Keep the leader clear of the backing and start it at the actual pin. */
export function buildLabelLeader({
  label,
  box,
  fontSizeMm,
}: {
  label: PlanLabel
  box: Box
  fontSizeMm: number
}): Line | undefined {
  const { anchor, color } = label
  const from = anchor.center
  const to = new BoardPoint(
    Math.max(box.xmin, Math.min(box.xmax, from.x)),
    Math.max(box.ymin, Math.min(box.ymax, from.y)),
  )
  const gap = new Segment(from, to)
  const [edge] = gap.intersect(anchor)
  if (
    edge === undefined ||
    Math.hypot(to.x - edge.x, to.y - edge.y) <= fontSizeMm * 0.55
  )
    return
  return {
    points: [edge, to],
    strokeColor: color,
    strokeWidth: fontSizeMm * 0.075,
    layer: "labels",
  }
}
