import { expect, test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { extractCopperGeometry } from "../../../src/board"
import { routeTransitions } from "../../../src/simulation"
import { copperExperiment } from "../../fixtures/copper-geometry-board"
import { renderViaAntipadCoupon } from "../../fixtures/via-antipad-coupon"

test("compares DDR3-sized via capacitance at two plane clearances", async () => {
  const results = []
  for (const clearanceMm of [0.3, 0.6]) {
    const circuit = await renderViaAntipadCoupon({
      topAntipadMm: clearanceMm,
      bottomAntipadMm: clearanceMm,
    })
    const db = cju([...circuit])
    const { scope: copperScope } = copperExperiment({ circuit })
    const geometry = extractCopperGeometry({ circuit, copperScope })
    const [via] = db.pcb_via.list()
    const ground = db.source_net.getWhere({ name: "GND" })
    assert(ground && via)
    assert.equal(via.outer_diameter, 0.2)
    assert.equal(via.hole_diameter, 0.1)
    assert.deepEqual(
      geometry.pours.map(({ polygon }) => polygon.length),
      [2, 2],
      "both planes have a cutout",
    )
    for (const { polygon } of geometry.pours) {
      const radialExtentMm = Math.max(
        ...polygon[1].map(([x, y]) => Math.hypot(x - via.x, y - via.y)),
      )
      assert.ok(Math.abs(2 * radialExtentMm - clearanceMm) < 0.002)
    }
    const { records } = routeTransitions({
      circuit,
      scope: copperScope,
      geometry,
      endpoint: ({ wire }) => wire.layer,
      groundPort: ground.source_net_id,
    })
    const transition = records.find(({ kind }) => kind === "via")
    assert(transition?.capacitanceF)
    assert.deepEqual(transition.padCapacitanceF, [0, 0])
    const { copperLayers, viaPlatingMm, relativePermittivity } =
      geometry.stackup
    const bottom = copperLayers[0]
    const top = copperLayers.at(-1)!
    const heightMm =
      (top.zMinMm + top.zMaxMm - bottom.zMinMm - bottom.zMaxMm) / 2
    const barrelDiameterMm = via.hole_diameter + 2 * viaPlatingMm!
    // Concentric coax, with the given plane opening as the shield diameter.
    const coaxFemtofarads =
      (2 * Math.PI * 8.8541878128 * relativePermittivity! * heightMm) /
      Math.log(clearanceMm / barrelDiameterMm)
    const stampedFemtofarads = transition.capacitanceF * 1e15
    // The extracted pour uses chordal arcs with up to 1 µm radial error.
    assert.ok(Math.abs(stampedFemtofarads / coaxFemtofarads - 1) < 0.01)
    results.push({
      clearanceMm,
      stampedFemtofarads,
      coaxFemtofarads,
    })
  }
  expect(
    results.map(
      ({ clearanceMm, stampedFemtofarads, coaxFemtofarads }) =>
        `${clearanceMm} mm: ${stampedFemtofarads.toFixed(1)} fF stamped, ${coaxFemtofarads.toFixed(1)} fF coax`,
    ),
  ).toMatchInlineSnapshot(`
    [
      "0.3 mm: 299.2 fF stamped, 297.4 fF coax",
      "0.6 mm: 159.0 fF stamped, 158.5 fF coax",
    ]
  `)
})
