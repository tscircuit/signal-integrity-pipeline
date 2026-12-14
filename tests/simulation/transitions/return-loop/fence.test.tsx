import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { returnLoop } from "../../../../src/simulation/transitions/return-loop"
import { renderViaAntipadCoupon } from "../../../fixtures/via-antipad-coupon"

test("a ninth stitch opposite a fence carries current regardless of input order", async () => {
  const circuit = await renderViaAntipadCoupon({
    stitches: [0.45, 0.8, 1.15, 1.5, 1.85, 2.2, 2.55, 2.9, -2.9],
    topAntipadMm: 0.4,
    bottomAntipadMm: 0.4,
  })
  const vias = cju([...circuit]).pcb_via.list()
  const signal = vias.find((v) => v.y === 0)!
  const candidates = vias
    .filter((v) => v !== signal)
    .sort((a, b) => Math.abs(a.y) - Math.abs(b.y) || b.y - a.y)
  const geometry = {
    signal,
    signalSpan: [0, 0.2],
    returnSpan: [0, 0.2],
    platingMm: 0.018,
  } as const
  const forward = returnLoop({ ...geometry, candidates })
  const reversed = returnLoop({
    ...geometry,
    candidates: [...candidates.slice(0, 7), candidates[8], candidates[7]],
  })
  assert.equal(forward.stitches.length, 9)
  // Direct inversion of the uncapped post matrix and loop matrix, same mesh.
  const directHenries = 116.937071686442e-12
  assert.ok(Math.abs(forward.inductanceH / directHenries - 1) < 1e-10)
  assert.ok(Math.abs(forward.stitches[8].currentFraction - 0.1560543) < 1e-6)
  assert.ok(Math.abs(forward.inductanceH / reversed.inductanceH - 1) < 1e-10)
  assert.ok(
    Math.abs(forward.stitches.reduce((s, p) => s + p.currentFraction, 0) - 1) <
      1e-10,
  )
})
