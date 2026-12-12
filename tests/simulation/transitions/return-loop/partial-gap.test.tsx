import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { returnLoop } from "../../../../src/simulation/transitions/return-loop"
import { renderViaAntipadCoupon } from "../../../fixtures/via-antipad-coupon"

test("moving either end just inside the reference gap preserves loop inductance in both directions", async () => {
  const circuit = await renderViaAntipadCoupon({
    stitches: [0.6],
    topAntipadMm: 0.4,
    bottomAntipadMm: 0.4,
  })
  const [signal, ground] = cju([...circuit]).pcb_via.list()
  for (const delta of [-0.001, 0, 0.001]) {
    for (const signalSpan of [
      [delta, 0.2 - delta],
      [0.2 - delta, delta],
      [delta, 0.2],
      [0.2, delta],
    ] as const) {
      let returnSpan: readonly [number, number] = [0, 0.2]
      if (signalSpan[0] > signalSpan[1]) returnSpan = [0.2, 0]
      const result = returnLoop({
        signal,
        candidates: [ground],
        signalSpan,
        returnSpan,
        platingMm: 0.018,
      })
      const reference = 4e-10 * 0.2 * Math.acosh(0.6 / 0.136)
      assert.ok(
        Math.abs(result.inductanceH / reference - 1) < 0.02,
        String(result.inductanceH),
      )
    }
  }
})
