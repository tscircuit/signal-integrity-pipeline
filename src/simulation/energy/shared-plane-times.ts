import type { RouteEnergy } from "../route-energy"

/** One reciprocal sheet response per connected group of skin currents, in seconds. */
export type PlaneTimes = (number | undefined)[]

/** Tolerate roundoff in copper thickness from subtracting layer heights. */
const RELATIVE_TOLERANCE = 1e-9

/** Two mutually coupled cells must share the same response, even indirectly through another cell. */
export function sharedPlaneTimes({
  skin,
  surfaces,
}: {
  skin: RouteEnergy
  surfaces: readonly ReadonlySet<number | undefined>[]
}): PlaneTimes {
  const times: PlaneTimes = new Array(surfaces.length)
  const visited = new Set<number>()
  for (let seed = 0; seed < surfaces.length; seed++) {
    if (visited.has(seed)) continue
    const group = new Set([seed])
    let time: number | undefined
    let mixed = false
    for (const row of group) {
      visited.add(row)
      for (const tau of surfaces[row]) {
        if (tau === undefined) mixed = true
        else if (time === undefined) time = tau
        else if (Math.abs(tau - time) > time * RELATIVE_TOLERANCE) mixed = true
      }
      for (const column of skin.rows[row].keys()) group.add(column)
    }
    if (mixed) time = undefined
    for (const row of group) times[row] = time
  }
  return times
}
