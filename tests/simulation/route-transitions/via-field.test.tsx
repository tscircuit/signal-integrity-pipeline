import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { extractCopperGeometry } from "../../../src/board"
import { routeTransitions } from "../../../src/simulation"
import { copperExperiment } from "../../fixtures/copper-geometry-board"
import { renderViaAntipadCoupon } from "../../fixtures/via-antipad-coupon"

test("through-via field approaches independent quadratic element capacitance for equal and unequal openings", async () => {
  // Nominal apertures in tools/reference/via.py. The TSX pours have polygonal cutouts.
  for (const [bottomAntipadMm, topAntipadMm, reference, innerPlanes] of [
    [0.3, 0.3, 186.359],
    [0.3, 0.3, 235.661, true],
    [0.6, 0.6, 137.97],
    [0.3, 0.6, 162.191],
    [0.6, 0.3, 162.191],
  ] as const) {
    const circuit = await renderViaAntipadCoupon({
      bottomAntipadMm,
      topAntipadMm,
      innerPlanes,
    })
    const { scope } = copperExperiment({ circuit })
    const geometry = extractCopperGeometry({
      referenceEdgeLimitMm: 2,
      copperConductivitySm: syntheticPhysics.materials.copperConductivitySm,
      circuit,
      copperScope: scope,
    })
    const groundPort = cju([...circuit]).source_net.getWhere({
      name: "GND",
    })!.source_net_id
    let previous = Infinity
    for (const refinement of [1, 2, 4]) {
      const { records, lines } = routeTransitions({
        geometry,
        circuit,
        scope,
        groundPort,
        refinement,
        endpoint: ({ wire }) => wire.layer,
      })
      const via = records.find((r) => r.kind === "via")!
      assert.ok(via.viaFieldSubdivisions)
      assert.deepEqual(via.padCapacitanceF, [0, 0])
      const stamped = lines
        .filter((line) => line.startsWith("CVT"))
        .reduce((sum, line) => sum + Number(line.split(" ").at(-1)), 0)
      assert.equal(stamped, via.capacitanceF)
      const error = Math.abs((stamped * 1e15) / reference - 1)
      let limit = 0.02
      if (refinement === 1) limit = 0.03
      if (refinement === 4) limit = 0.009
      assert.ok(
        error < limit && error < previous,
        `${bottomAntipadMm}/${topAntipadMm} at ${refinement}: ${stamped * 1e15} fF`,
      )
      previous = error
    }
  }
})
