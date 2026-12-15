import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { extractCopperGeometry } from "../../../src/board"
import { routeTransitions } from "../../../src/simulation"
import { requireReturnPath } from "../../../src/simulation/require-return-path"
import { copperExperiment } from "../../fixtures/copper-geometry-board"
import { renderViaAntipadCoupon } from "../../fixtures/via-antipad-coupon"

test("a via on a routed ground trace is not found as a return stitch", async () => {
  const circuit = await renderViaAntipadCoupon({
    topAntipadMm: 0.4,
    bottomAntipadMm: 0.4,
    routedStitches: [0.6],
  })
  const db = cju([...circuit])
  const stitchTrace = db.pcb_trace.getWhere({
    source_trace_id: db.source_trace.getWhere({ name: "S1" })!.source_trace_id,
  })!
  const stitch = db.pcb_via.getWhere({
    pcb_trace_id: stitchTrace.pcb_trace_id,
  })!
  // Core writes routed vias with only the trace they belong to.
  assert.equal(stitch.source_trace_id, undefined)
  assert.equal(stitch.source_net_id, undefined)
  const { scope } = copperExperiment({ circuit })
  const geometry = extractCopperGeometry({
    referenceEdgeLimitMm: 2,
    copperConductivitySm: syntheticPhysics.materials.copperConductivitySm,
    circuit,
    copperScope: scope,
  })
  const { records } = routeTransitions({
    circuit,
    scope,
    geometry,
    endpoint: ({ wire }) => wire.layer,
    groundPort: db.source_net.getWhere({ name: "GND" })!.source_net_id,
  })
  const via = records.find((record) => record.kind === "via")!
  assert.equal(via.nearestGroundVia, null)
  assert.equal(via.unresolvedReturn, true)
  assert.throws(() => requireReturnPath(records), {
    code: "supply_reference",
    subjects: [{ kind: "record", id: via.id }],
  })
})
