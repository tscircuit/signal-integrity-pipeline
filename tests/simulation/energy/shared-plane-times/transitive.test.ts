import { test } from "bun:test"
import assert from "node:assert/strict"
import { sharedPlaneTimes } from "../../../../src/simulation/energy/shared-plane-times"
import { RouteEnergy } from "../../../../src/simulation/route-energy"

test("refuses a half-space substitution for a transitively coupled group", () => {
  const skin = new RouteEnergy({ size: 5 })
  for (const [row, column] of [
    [0, 1],
    [1, 2],
    [3, 4],
  ]) {
    skin.add({ row, column, coefficient: -0.1 })
    skin.add({ row: column, column: row, coefficient: -0.1 })
  }
  const surfaces = [20, 20, 80, 80, 80 + 1e-12].map((t) => new Set([t]))
  assert.throws(() => sharedPlaneTimes({ skin, surfaces }), {
    code: "simulation_capability",
  })
  assert.throws(
    () =>
      sharedPlaneTimes({
        skin,
        surfaces: [20, 20, 20, 80, 80 + 1e-12].map((t) => new Set([t])),
      }),
    { code: "simulation_capability" },
  )
})
