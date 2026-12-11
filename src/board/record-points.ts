import { isPoint } from "./is-point"
import type { Point } from "./schema"

/** Every coordinate a record carries, whatever its shape. */
export function recordPoints(record: object): Point[] {
  const { center, anchor_position, route, points, outline } = record as Record<
    string,
    unknown
  >
  const pointLists = [route, points, outline].filter(Array.isArray)
  return [record, center, anchor_position, ...pointLists.flat()].filter(isPoint)
}
