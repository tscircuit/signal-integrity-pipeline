import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { extractCopperGeometry } from "../../../src/board"
import { Diagnostic } from "../../../src/kernel"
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
  const geometry = extractCopperGeometry({
    referenceEdgeLimitMm: 2,
    copperConductivitySm: syntheticPhysics.materials.copperConductivitySm,
    circuit,
    copperScope: scope,
  })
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
  const signal = cju([...circuit])
    .pcb_via.list()
    .find((v) => v.y === 0)!
  for (const barrel of [undefined, 0]) {
    assert.throws(
      () =>
        routeTransitions({
          ...settings,
          viaCoaxDiameterMm: { [signal.pcb_via_id]: { barrel } },
        }),
      (error: unknown) => {
        const issue = Diagnostic.from(JSON.parse(JSON.stringify(error)))
        assert.equal(issue?.code, "via_diameter_required")
        assert.deepEqual(issue.subjects, [
          { kind: "record", id: signal.pcb_via_id },
          { kind: "option", id: "barrel" },
        ])
        return true
      },
    )
  }
  assert.throws(
    () =>
      routeTransitions({
        ...settings,
        viaCoaxDiameterMm: {
          [signal.pcb_via_id]: { barrel: 0.6, topStub: 0.7 },
        },
      }),
    {
      code: "via_diameter_unexpected",
      subjects: [
        { kind: "record", id: signal.pcb_via_id },
        { kind: "option", id: "topStub" },
      ],
    },
  )
  const { records, warnings } = routeTransitions({
    ...settings,
    viaCoaxDiameterMm: { [signal.pcb_via_id]: { barrel: 0.6 } },
  })
  const via = records.find((r) => r.kind === "via")!
  assert.deepEqual(via.viaCoaxDiameterMm, { barrel: 0.6 })
  assert.equal(via.viaFieldSubdivisions, undefined)
  assert.ok(warnings.some((w) => w.includes("Irregular plane opening")))
})
