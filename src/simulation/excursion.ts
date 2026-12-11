import { extent } from "./extent"

/** How far a curve leaves the common 5–95 % band, above or below. */
export function excursion({
  levels,
  low,
  high,
}: {
  levels: readonly number[]
  low: number
  high: number
}): number {
  const [least, most] = extent(levels)
  return Math.max(most - high, low - least)
}
