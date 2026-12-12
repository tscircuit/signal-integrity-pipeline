import { test } from "bun:test"
import assert from "node:assert/strict"
import { receiverMargin } from "../../../src/pipeline/receiver-margin"
import { routedVisualFixture } from "../../fixtures/routed-visual"

test("a dropped first pulse cannot masquerade as two extra bits of flight time", async () => {
  const { root } = await routedVisualFixture()
  const [plan] = root.experimentsAfter("TransientChannelSimulationPlanSolver")
  const drive = plan.controls[plan.id].stimuli[0]
  for (const bits of ["01", "10", "010101", "101010"]) {
    const result = receiverMargin({
      stimulus: {
        ...drive,
        bit_duration_ms: 1e-6,
        start_time_ms: 0,
        transmission_pattern: {
          ...drive.transmission_pattern,
          bits,
          repeat: bits.length === 2,
        },
      },
      times: [0, 1, 2, 3, 3.15, 3.35, 4.15, 4.35, 5.15, 5.35, 6.25].map(
        (t) => t * 1e-9,
      ),
      values: [0, 0, 0, 0, 0, 3, 3, 0, 0, 3, 3].map((v) => {
        if (bits[0] === "0") return v
        return 3 - v
      }),
      low: 1,
      high: 2,
    })
    assert.ok(result && result.missedCenters > 0)
    assert.equal(result.ambiguousArrival, true)
    assert.equal(result.arrivalWindow, undefined)
  }
})
