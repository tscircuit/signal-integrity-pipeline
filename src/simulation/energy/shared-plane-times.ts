import { fail } from "../diagnostics"
import type { RouteEnergy } from "../route-energy"

/** One reciprocal sheet response per connected group of skin currents, in seconds. */
export type PlaneTimes = number[]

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
    for (const row of group) {
      visited.add(row)
      if (!surfaces[row].size)
        fail("simulation_capability", `No reference foil at cell ${row}`)
      for (const tau of surfaces[row]) {
        if (tau === undefined || !Number.isFinite(tau) || tau <= 0)
          fail(
            "simulation_capability",
            `Cell ${row} has no single finite reference foil response`,
            {
              hint: "Inspect the reference layers. Standard accuracy explicitly uses infinite-thickness returns.",
            },
          )
        if (time !== undefined && tau !== time)
          fail(
            "simulation_capability",
            `Coupled cells ${seed} and ${row} have incompatible reference diffusion times (${time} and ${tau} seconds)`,
            {
              hint: "Finite foil requires one response per coupled group. Standard accuracy uses infinite-thickness returns.",
            },
          )
        time = tau
      }
      for (const column of skin.rows[row].keys()) group.add(column)
    }
    if (time === undefined)
      fail(
        "simulation_capability",
        `No reference foil for coupled group at cell ${seed}`,
      )
    for (const row of group) times[row] = time
  }
  return times
}
