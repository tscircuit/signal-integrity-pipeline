import { test } from "bun:test"
import assert from "node:assert/strict"
import { causalLossPoles, causalLossResponse } from "../../../src/extraction"

test("each shifted conductor follows the square root independently of the other model", () => {
  const reduced = causalLossPoles({
    riseSeconds: 300e-12,
    lowestStimulusFrequencyHz: 20e6,
    maximumCrossoverRate: 2 * Math.PI * 25e6,
  })
  // Same numerical budgets as the unshifted bands, applied directly to both components.
  for (const [poles, low, high, budget] of [
    [reduced, 20e6, 2.5e9, 0.05],
    [causalLossPoles(), 10e6, 5e9, 0.01],
  ] as const) {
    for (const h of [1, 1e3, 1e5, 250e3, 500e3, 1e6, 5e6, 25e6]) {
      const shift = 2 * Math.PI * h
      for (let i = 0; i <= 200; i++) {
        const frequency = low * (high / low) ** (i / 200)
        const { skinReal, skinImaginary } = causalLossResponse({
          frequency,
          shift,
          poles,
        })
        // sqrt(2(h+jf)) has magnitude squared 2 hypot(h,f) and real*imaginary = f.
        const real = Math.sqrt(Math.hypot(h, frequency) + h)
        const imaginary = frequency / real
        assert.ok(Math.abs((Math.sqrt(2 * h) + skinReal) / real - 1) < budget)
        assert.ok(Math.abs(skinImaginary / imaginary - 1) < budget)
      }
    }
  }
})
