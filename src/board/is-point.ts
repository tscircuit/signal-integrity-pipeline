import type { Point } from "./schema"

/** A point with numeric x and y. */
export function isPoint(item: unknown): item is Point {
  if (typeof item !== "object" || item === null) return false
  const { x, y } = item as Partial<Point>
  return typeof x === "number" && typeof y === "number"
}
