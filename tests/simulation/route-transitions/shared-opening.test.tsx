import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { extractCopperGeometry } from "../../../src/board"
import { routeTransitions } from "../../../src/simulation"
import { copperExperiment } from "../../fixtures/copper-geometry-board"
import { renderViaAntipadCoupon } from "../../fixtures/via-antipad-coupon"

test("a shared slot cannot qualify for a concentric field solve", async () => {
  const circuit = await renderViaAntipadCoupon({
    bottomAntipadMm: 0.6,
    topAntipadMm: 0.6,
    adjacent: true,
  })
  const { scope } = copperExperiment({ circuit })
  const geometry = extractCopperGeometry({ circuit, copperScope: scope })
  const groundPort = cju([...circuit]).source_net.getWhere({
    name: "GND",
  })!.source_net_id
  const settings: Parameters<typeof routeTransitions>[0] = {
    circuit,
    scope,
    geometry,
    groundPort,
    refinement: 2,
    endpoint: ({ wire }) => wire.layer,
  }
  assert.throws(() => routeTransitions(settings), /viaCoaxDiameterMm/)
  const signal = cju([...circuit])
    .pcb_via.list()
    .find((v) => v.y === 0)!
  const { records, warnings } = routeTransitions({
    ...settings,
    viaCoaxDiameterMm: { [signal.pcb_via_id]: { barrel: 0.6 } },
  })
  const via = records.find((r) => r.kind === "via")!
  assert.deepEqual(via.viaCoaxDiameterMm, { barrel: 0.6 })
  assert.equal(via.viaFieldSubdivisions, undefined)
  assert.ok(warnings.some((w) => w.includes("Irregular plane opening")))
})
