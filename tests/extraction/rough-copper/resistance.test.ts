import { test } from "bun:test"
import assert from "node:assert/strict"
import { causalLossResponse, roughCopper } from "../../../src/extraction"

test("passive foil resistance tracks the Hammerstad-Jensen curve between fit points", () => {
  for (const rms of [0, 0.25, 0.5, 1, 2, 4, 8]) {
    const poles = roughCopper({ rmsUm: rms, conductivitySm: 58e6 })
    assert.ok(poles.every((p) => p.skin > 0 && p.rate > 0))
    let worst = 0
    for (let k = 0; k <= 200; k++) {
      const frequency = 1e7 * 500 ** (k / 200)
      const depthUm =
        1e6 / Math.sqrt(Math.PI * frequency * 4e-7 * Math.PI * 5.8e7)
      const target = 1 + (2 / Math.PI) * Math.atan(1.4 * (rms / depthUm) ** 2)
      const response = causalLossResponse({ poles, frequency })
      worst = Math.max(
        worst,
        Math.abs(response.skinReal / (target * Math.sqrt(frequency)) - 1),
      )
    }
    assert.ok(worst < 0.01)
  }
})
