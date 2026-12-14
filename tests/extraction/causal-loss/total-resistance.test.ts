import { test } from "bun:test"
import assert from "node:assert/strict"
import { causalLossPoles, causalLossResponse } from "../../../src/extraction"

test("each shifted conductor follows the square root independently of the other model", () => {
  const reduced = causalLossPoles({
    riseSeconds: 300e-12,
    lowestStimulusFrequencyHz: 20e6,
  })
  // Round the continuous bounds from tools/reference/loss.py upward.
  for (const [poles, low, high, budget] of [
    [reduced, 20e6, 2.5e9, 0.0073],
    [causalLossPoles(), 10e6, 5e9, 0.00049],
  ] as const) {
    for (const shift of [-1, NaN, Infinity])
      assert.throws(
        () => causalLossResponse({ frequency: low, shift, poles }),
        RangeError,
      )
    const zero = causalLossResponse({ frequency: low, shift: 0, poles })
    const near = causalLossResponse({
      frequency: low,
      shift: Number.EPSILON * low,
      poles,
    })
    // At a vanishing shift the omitted DC term scales as sqrt(shift).
    assert.ok(
      Math.abs(zero.skinReal - near.skinReal) < Math.sqrt(Number.EPSILON * low),
    )
    for (const h of [
      0, 1, 1e3, 1e5, 250e3, 500e3, 1e6, 5e6, 25e6, 100e6, 1e9, 5e9,
    ]) {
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
        const resistance = Math.sqrt(2 * h) + skinReal
        assert.ok(
          Math.hypot(resistance - real, skinImaginary - imaginary) <
            budget * Math.hypot(real, imaginary),
        )
        assert.ok(Math.abs(resistance / real - 1) < Math.SQRT2 * budget)
        assert.ok(Math.abs(skinImaginary / imaginary - 1) < Math.SQRT2 * budget)
      }
    }
  }
})
