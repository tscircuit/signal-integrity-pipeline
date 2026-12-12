import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { returnLoop } from "../../../../src/simulation/transitions/return-loop"
import { renderViaAntipadCoupon } from "../../../fixtures/via-antipad-coupon"

test("thin parallel-plane loop follows the two-cylinder external inductance instead of saturating", async () => {
  for (const distance of [0.6, 3]) {
    const circuit = await renderViaAntipadCoupon({
      stitches: [distance],
      topAntipadMm: 0.4,
      bottomAntipadMm: 0.4,
    })
    const [signal, ground] = cju([...circuit]).pcb_via.list()
    const result = returnLoop({
      signal,
      candidates: [ground],
      signalSpan: [0, 0.2],
      returnSpan: [0, 0.2],
      platingMm: 0.018,
    })
    // External TEM inductance of two equal round conductors between ideal mirrors.
    const expected = 4e-10 * 0.2 * Math.acosh(distance / 0.136)
    assert.ok(
      Math.abs(result.inductanceH / expected - 1) < 0.01,
      `${distance} mm: ${result.inductanceH} H vs ${expected} H`,
    )
  }
})
