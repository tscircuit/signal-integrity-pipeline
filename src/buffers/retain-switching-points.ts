import { retainWithinTolerance } from "./retain-within-tolerance"
import type { SwitchingPoint } from "./switching-breakpoints-shared"

/** Keep extrema, hold boundaries and both sides of any instantaneous edge at exact times. */
export function retainSwitchingPoints({
  points,
  tolerance,
}: {
  points: readonly SwitchingPoint[]
  tolerance: number
}): Set<number> {
  const last = points.length - 1
  const retained = new Set([0])
  let first = 0
  for (let index = 1; index <= last; index++) {
    const before = points[index - 1]
    const point = points[index]
    const after = points[index + 1]
    if (
      index < last &&
      before.timeSeconds < point.timeSeconds &&
      point.timeSeconds < after.timeSeconds &&
      Math.sign(point.coefficient - before.coefficient) ===
        Math.sign(after.coefficient - point.coefficient)
    ) {
      continue
    }
    retained.add(index)
    const splits = retainWithinTolerance({
      points,
      first,
      last: index,
      tolerance,
    })
    for (const split of splits) retained.add(split)
    first = index
  }
  return retained
}
