import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { returnLoop } from "../../../src/simulation/transitions/return-loop"
import { renderViaAntipadCoupon } from "../../fixtures/via-antipad-coupon"

test("oppositely directed unequal posts match independent midpoint integration", async () => {
  const circuit = await renderViaAntipadCoupon({
    stitches: [0.6],
    topAntipadMm: 0.4,
    bottomAntipadMm: 0.4,
  })
  const [signal, ground] = cju([...circuit]).pcb_via.list()
  const result = returnLoop({
    signal,
    candidates: [ground],
    signalSpan: [0, 0.8],
    returnSpan: [1.1, 0.1],
    platingMm: 0.02,
  })
  const n = 400
  let integral = 0
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x = (i + 0.5) / n
      const y = (j + 0.5) / n
      integral +=
        0.8 ** 2 / Math.hypot(0.8 * (x - y), 0.07) +
        1 / Math.hypot(x - y, 0.07) +
        1.6 / Math.hypot(0.8 * x - y - 0.1, 0.6)
    }
  }
  assert.ok(
    Math.abs(result.inductanceH / ((1e-10 * integral) / n ** 2) - 1) < 1e-5,
  )
})
