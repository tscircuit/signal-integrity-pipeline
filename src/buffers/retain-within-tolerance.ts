import type { PointRange, SwitchingPoint } from "./switching-breakpoints-shared"

/** Bound vertical interpolation error by splitting at the first worst knot. */
export function retainWithinTolerance({
  points,
  first,
  last,
  tolerance,
}: {
  points: readonly SwitchingPoint[]
  first: number
  last: number
  tolerance: number
}): number[] {
  const splits: number[] = []
  const pending: PointRange[] = [[first, last]]
  while (pending.length) {
    const [left, right] = pending.pop()!
    if (right - left < 2) continue
    const start = points[left]
    const stop = points[right]
    const slope =
      (stop.coefficient - start.coefficient) /
      (stop.timeSeconds - start.timeSeconds)
    let worstError = tolerance
    let split = left
    for (let index = left + 1; index < right; index++) {
      const { timeSeconds, coefficient } = points[index]
      const interpolated =
        start.coefficient + slope * (timeSeconds - start.timeSeconds)
      const error = Math.abs(coefficient - interpolated)
      if (error <= worstError) continue
      worstError = error
      split = index
    }
    if (split === left) continue
    splits.push(split)
    pending.push([left, split], [split, right])
  }
  return splits
}
