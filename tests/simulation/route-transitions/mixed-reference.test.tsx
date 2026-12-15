import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { extractCopperGeometry } from "../../../src/board"
import { routeTransitions } from "../../../src/simulation"
import { requireReturnPath } from "../../../src/simulation/require-return-path"
import { copperExperiment } from "../../fixtures/copper-geometry-board"
import { renderViaAntipadCoupon } from "../../fixtures/via-antipad-coupon"

test("ground vias cannot bridge a ground-to-power reference change", async () => {
  for (const distance of [0.6, 2]) {
    const circuit = await renderViaAntipadCoupon({
      bottomAntipadMm: 0.4,
      topAntipadMm: 0.4,
      powerReference: true,
      stitches: [distance],
    })
    const { scope } = copperExperiment({ circuit, railNetName: "VCC" })
    const geometry = extractCopperGeometry({
      referenceEdgeLimitMm: 2,
      copperConductivitySm: syntheticPhysics.materials.copperConductivitySm,
      circuit,
      copperScope: scope,
    })
    const groundPort = cju([...circuit]).source_net.getWhere({
      name: "GND",
    })!.source_net_id
    const { records, warnings } = routeTransitions({
      circuit,
      scope,
      geometry,
      groundPort,
      endpoint: ({ wire }) => wire.layer,
    })
    const via = records.find((r) => r.kind === "via")!
    assert.ok(warnings.some((w) => w.includes("power plane")))
    assert.equal(via.nearestGroundVia, null)
    assert.equal(via.groundViaDistanceMm, null)
    assert.equal(via.unresolvedReturn, true)
    assert.equal(via.returnInductanceH, null)
    assert.ok(Number(via.inductanceH) > 0)
    assert.throws(() => requireReturnPath(records), {
      code: "supply_reference",
      subjects: [{ kind: "record", id: via.id }],
    })
  }
})
