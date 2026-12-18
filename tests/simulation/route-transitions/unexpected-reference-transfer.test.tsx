import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { extractCopperGeometry } from "../../../src/board"
import { routeTransitions } from "../../../src/simulation"
import { copperExperiment } from "../../fixtures/copper-geometry-board"
import { renderViaAntipadCoupon } from "../../fixtures/via-antipad-coupon"

test("a declared transfer is refused where ground stitches join the references", async () => {
  const circuit = await renderViaAntipadCoupon({
    bottomAntipadMm: 0.4,
    topAntipadMm: 0.4,
    stitches: [0.6],
  })
  const { scope } = copperExperiment({ circuit })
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
  const via = routeTransitions(transition).records.find(
    (r) => r.kind === "via",
  )!
  assert.ok(Number(via.returnInductanceH) > 0)
  assert.throws(
    () =>
      routeTransitions({
        ...transition,
        referenceTransferInductanceH: { [via.id]: 1e-9 },
      }),
    {
      code: "reference_transfer_unexpected",
      subjects: [
        { kind: "record", id: via.id },
        { kind: "option", id: "referenceTransferInductanceH" },
      ],
    },
  )
})
