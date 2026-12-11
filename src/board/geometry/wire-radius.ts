import type { RoutedPoint } from "./types"

/** A tapered wire can reach either of its specified edge widths. */
export function wireRadius(point: RoutedPoint): number {
  if (point.route_type === "via") return 0
  const widths = [point.width, point.end_width]
  return Math.max(...widths.filter((width) => width !== undefined)) / 2
}
