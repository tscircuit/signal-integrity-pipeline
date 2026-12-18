import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { extractCopperGeometry } from "../../../src/board"
import { routeTransitions } from "../../../src/simulation"
import { requireReturnPath } from "../../../src/simulation/require-return-path"
import { copperExperiment } from "../../fixtures/copper-geometry-board"
import { renderViaAntipadCoupon } from "../../fixtures/via-antipad-coupon"

test("a declared loop inductance joins a ground-to-power reference change", async () => {
  const circuit = await renderViaAntipadCoupon({
    bottomAntipadMm: 0.4,
    topAntipadMm: 0.4,
    powerReference: true,
    stitches: [0.6],
  })
  const { scope } = copperExperiment({ circuit, railNetName: "VCC" })
  const geometry = extractCopperGeometry({
    referenceEdgeLimitMm: 2,
    circuit,
    copperScope: scope,
  })
  const groundPort = cju([...circuit]).source_net.getWhere({
    name: "GND",
  })!.source_net_id
  const transition = {
    circuit,
    scope,
    geometry,
    groundPort,
    endpoint: ({ wire }: { wire: { layer: string } }) => wire.layer,
  }
  const refused = routeTransitions(transition).records.find(
    (r) => r.kind === "via",
  )!
  assert.throws(() => requireReturnPath([refused]), {
    code: "supply_reference",
    text: new RegExp(`referenceTransferInductanceH\\["${refused.id}"\\]`),
  })
  const { records, lines, warnings } = routeTransitions({
    ...transition,
    referenceTransferInductanceH: { [refused.id]: 1.2e-9 },
  })
  const via = records.find((r) => r.kind === "via")!
  assert.equal(via.unresolvedReturn, undefined)
  assert.equal(via.inductanceH, 0)
  assert.equal(via.returnInductanceH, 1.2e-9)
  assert.equal(via.referenceTransferInductanceH, 1.2e-9)
  assert.ok(lines.some((line) => /^LVT0 VT0end \S+ 1\.2e-9$/.test(line)))
  assert.ok(
    warnings.some((w) => w.includes("caller-supplied reference transfer")),
  )
  requireReturnPath(records)
})
