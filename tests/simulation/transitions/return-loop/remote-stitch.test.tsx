import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { returnLoop } from "../../../../src/simulation/transitions/return-loop"
import { renderViaAntipadCoupon } from "../../../fixtures/via-antipad-coupon"

test("a distant post carries less return current even when the gap is thin", async () => {
  const circuit = await renderViaAntipadCoupon({
    stitches: [0.6, -3],
    topAntipadMm: 0.4,
    bottomAntipadMm: 0.4,
  })
  const vias = cju([...circuit]).pcb_via.list()
  const signal = vias.find((v) => v.y === 0)!
  const candidates = vias
    .filter((v) => v !== signal)
    .sort((a, b) => Math.abs(a.y) - Math.abs(b.y))
  for (const height of [0.1, 0.2]) {
    const loop = returnLoop({
      signal,
      candidates,
      signalSpan: [height, 0],
      returnSpan: [height, 0],
      platingMm: 0.018,
    })
    const [near, far] = loop.stitches
    assert.ok(far.currentFraction > 0 && far.currentFraction < 0.3)
    assert.ok(Math.abs(near.currentFraction + far.currentFraction - 1) < 1e-12)
  }
})
