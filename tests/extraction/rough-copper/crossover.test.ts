import { test } from "bun:test"
import assert from "node:assert/strict"
import { causalLossResponse, roughCopper } from "../../../src/extraction"

test("the shifted strip preserves added wall resistance for non-default conductivity", () => {
  const conductivitySm = 3e7
  const poles = roughCopper({ rmsUm: 2, conductivitySm })
  for (const shift of [0, 2 * Math.PI * 25e6, 2 * Math.PI * 100e6]) {
    for (const frequency of [1e7, 1e8, 1e9, 5e9]) {
      const smooth = causalLossResponse({ frequency, shift })
      const rough = causalLossResponse({ frequency, shift, poles })
      const increment =
        (rough.skinReal - smooth.skinReal) / Math.sqrt(frequency)
      const target =
        (2 / Math.PI) *
        Math.atan(
          1.4 * 4e-12 * Math.PI * frequency * 4e-7 * Math.PI * conductivitySm,
        )
      assert.ok(Math.abs(increment - target) < 0.01)
    }
  }
})
