import { test } from "bun:test"
import assert from "node:assert/strict"
import { causalLossPoles, causalLossResponse } from "../../../src/extraction"

/** Qualify the fitted band against the original model. */
const MINIMUM_FREQUENCY = 20e6
const MAXIMUM_FREQUENCY = 2.5e9
// Cover the entire wide band, including crossovers above the reduced band.
const MAXIMUM_CROSSOVER = 5e9
const RELATIVE_TOLERANCE = 0.05

test("bounds the shifted skin response across the qualified crossover band", () => {
  const band = {
    riseSeconds: 300e-12,
    lowestStimulusFrequencyHz: MINIMUM_FREQUENCY,
  }
  const poles = causalLossPoles(band)
  const widePoles = causalLossPoles()
  assert.equal(poles.length, 5)
  for (let i = 0; i <= 100; i++) {
    const crossover = (i ** 2 * MAXIMUM_CROSSOVER) / 100 ** 2
    const shift = 2 * Math.PI * crossover
    for (let j = 0; j <= 200; j++) {
      const frequency =
        MINIMUM_FREQUENCY * (MAXIMUM_FREQUENCY / MINIMUM_FREQUENCY) ** (j / 200)
      const reduced = causalLossResponse({ frequency, shift, poles })
      const wide = causalLossResponse({ frequency, shift, poles: widePoles })
      const resistance = reduced.skinReal / wide.skinReal
      const reactance = reduced.skinImaginary / wide.skinImaginary
      for (const ratio of [resistance, reactance, reactance / resistance]) {
        assert.ok(
          Math.abs(ratio - 1) < RELATIVE_TOLERANCE,
          `${crossover} Hz crossover at ${frequency} Hz: ${ratio}`,
        )
      }
    }
  }
})
