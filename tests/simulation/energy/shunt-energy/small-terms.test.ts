import { test } from "bun:test"
import assert from "node:assert/strict"
import { seriesEnergy } from "../../../../src/simulation/energy/series-energy"
import { shuntEnergy } from "../../../../src/simulation/energy/shunt-energy"
import { RouteEnergy } from "../../../../src/simulation/route-energy"

test("uniform rescaling preserves coupling and rejects impossible self energy", () => {
  for (const scale of [1, 1e-26]) {
    const matrix = new RouteEnergy({ size: 2 })
    for (const row of [0, 1]) {
      matrix.set({ row, column: row, coefficient: 2 * scale })
      matrix.set({ row, column: 1 - row, coefficient: -scale })
    }
    const options = { tag: "A", nodes: ["a", "b"], matrix }
    assert.equal(shuntEnergy(options).length, 3)
    assert.ok(
      shuntEnergy({ ...options, rate: 1e9 }).some((line) =>
        line.startsWith("GAS0_1 "),
      ),
    )
    const series = { ...options, before: options.nodes, after: ["c", "d"] }
    assert.ok(
      seriesEnergy({ ...series, kind: "L" }).includes("KA0_1 LA0 LA1 -0.5"),
    )
    assert.ok(
      seriesEnergy({ ...series, kind: "R" }).includes("GA0_1 Ar0 0 Ar1 0 -0.5"),
    )
    for (const coefficient of [0, -scale]) {
      matrix.set({ row: 0, column: 0, coefficient })
      assert.throws(() => shuntEnergy(options), { code: "electrical_input" })
    }
  }
})
