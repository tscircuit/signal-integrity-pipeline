import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { extractCopperGeometry } from "../../../src/board"
import { routeTransitions } from "../../../src/simulation"
import { copperExperiment } from "../../fixtures/copper-geometry-board"
import { renderViaAntipadCoupon } from "../../fixtures/via-antipad-coupon"

test("a second symmetric ground stitch reduces loop inductance and shares the return equally", async () => {
  const loops = []
  for (const stitches of [[0.6], [0.6, -0.6]]) {
    const circuit = await renderViaAntipadCoupon({
      topAntipadMm: 0.4,
      bottomAntipadMm: 0.4,
      stitches,
    })
    const db = cju([...circuit])
    const { scope } = copperExperiment({ circuit })
    const geometry = extractCopperGeometry({ circuit, copperScope: scope })
    const { records, lines } = routeTransitions({
      circuit,
      scope,
      geometry,
      endpoint: ({ wire }) => wire.layer,
      groundPort: db.source_net.getWhere({ name: "GND" })!.source_net_id,
    })
    const via = records.find((record) => record.kind === "via")!
    assert.equal(via.planeSpreading, true)
    assert.ok(via.nearestGroundVia)
    assert.ok(Number(via.returnInductanceH) > 0)
    assert.ok(lines.some((line) => line.startsWith("RVT0skin8 ")))
    const shares = via.returnStitches as { currentFraction: number }[]
    assert.equal(shares.length, stitches.length)
    for (const share of shares)
      assert.ok(Math.abs(share.currentFraction - 1 / stitches.length) < 1e-9)
    loops.push(Number(via.inductanceH) + Number(via.returnInductanceH))
  }
  assert.ok(loops[1] > 0 && loops[1] < loops[0])
})
