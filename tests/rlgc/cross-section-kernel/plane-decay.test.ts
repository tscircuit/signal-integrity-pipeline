import { test } from "bun:test"
import assert from "node:assert/strict"
import { createPanelKernel } from "../../../src/rlgc/cross-section-kernel"

test("midplane potential follows exponential decay past 200 plane spacings", () => {
  // Vanishing horizontal panels at mid-height approach log(coth(pi*x/2))/(2*pi).
  // Its first term is exp(-pi*x)/pi. The relative remainder is O(exp(-2*pi*x)).
  const spacings = [0, 201, 228, 300]
  const potential = createPanelKernel({
    planeSpacingMm: 1,
    panels: spacings.map((centerXMm, conductorIndex) => ({
      centerXMm,
      centerZMm: 0.5,
      tangentX: 1,
      tangentZ: 0,
      lengthMm: Number.EPSILON,
      conductorIndex,
      relativePermittivity: 1,
      lossTangent: 0,
      permittivityContrast: 0,
      contrastLossDerivative: 0,
    })),
  })
  for (const i of [1, 2]) {
    const expected = Math.exp(-Math.PI * spacings[i]) / Math.PI
    assert(expected > 0)
    assert(
      Math.abs(potential(0, i) - expected) <=
        16 * (Number.MIN_VALUE + Number.EPSILON * expected),
    )
  }
  assert.equal(potential(0, 3), 0)
})
