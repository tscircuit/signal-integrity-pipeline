import type { PcbTrace } from "circuit-json"
import type { Point } from "graphics-debug"

/** Include a through-pad route's two endpoints in its planar bounds. */
export function getTracePoints(trace: PcbTrace): Point[] {
  return trace.route.flatMap((point) => {
    if (point.route_type === "through_pad") return [point.start, point.end]
    return [point]
  })
}
