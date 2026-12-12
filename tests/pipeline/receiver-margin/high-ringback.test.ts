import { test } from "bun:test"
import assert from "node:assert/strict"
import { receiverMargin } from "../../../src/pipeline/receiver-margin"
import { routedVisualFixture } from "../../fixtures/routed-visual"

test("a high pattern counts the interpolated time below Vinh and a missed bit center", async () => {
  const { root } = await routedVisualFixture()
  const [plan] = root.experimentsAfter("TransientChannelSimulationPlanSolver")
  const drive = plan.controls[plan.id].stimuli[0]
  const result = receiverMargin({
    stimulus: {
      ...drive,
      bit_duration_ms: 1e-6,
      start_time_ms: 0,
      initial_state: 1,
      transmission_pattern: { ...drive.transmission_pattern, bits: "1" },
    },
    times: [0, 0.4e-9, 0.6e-9, 1e-9, 2e-9],
    values: [3, 1, 1, 3, 3],
    low: 0.8,
    high: 2,
  })
  assert.equal(result?.worstCenterV, -1)
  assert.equal(result?.sampledBits, 2)
  assert.equal(result?.missedCenters, 1)
  assert.ok(Math.abs(result.outsideBandSeconds! - 0.6e-9) < 1e-18)
})
