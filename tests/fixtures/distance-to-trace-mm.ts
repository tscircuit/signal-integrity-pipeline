import type {
  PcbTrace,
  PcbTraceRoutePointVia,
  PcbTraceRoutePointWire,
  Point,
} from "circuit-json"

/** Shortest distance in mm from a board point to the straight runs between a trace's wire and via points. */
export function distanceToTraceMm({
  point,
  trace,
}: {
  point: Point
  trace: PcbTrace
}): number {
  const corners = trace.route.filter(
    (corner): corner is PcbTraceRoutePointWire | PcbTraceRoutePointVia =>
      "x" in corner,
  )
  let distanceMm = Infinity
  for (let i = 1; i < corners.length; i++) {
    const from = corners[i - 1]
    const to = corners[i]
    const dx = to.x - from.x
    const dy = to.y - from.y
    const lengthSquared = dx * dx + dy * dy
    let fraction = 0
    if (lengthSquared > 0)
      fraction =
        ((point.x - from.x) * dx + (point.y - from.y) * dy) / lengthSquared
    fraction = Math.min(1, Math.max(0, fraction))
    const x = from.x + fraction * dx
    const y = from.y + fraction * dy
    distanceMm = Math.min(distanceMm, Math.hypot(point.x - x, point.y - y))
  }
  return distanceMm
}
