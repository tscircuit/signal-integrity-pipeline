import { test } from "bun:test"
import assert from "node:assert/strict"
import { receiverMargin } from "../../../src/pipeline/receiver-margin"
import { routedVisualFixture } from "../../fixtures/routed-visual"

test("late data misses center but has a continuous sampling window after ringing", async () => {
  const { root } = await routedVisualFixture()
  const [plan] = root.experimentsAfter("TransientChannelSimulationPlanSolver")
  const drive = plan.controls[plan.id].stimuli[0]
  const input = {
    stimulus: {
      ...drive,
      bit_duration_ms: 1e-6,
      start_time_ms: 0,
      transmission_pattern: {
        ...drive.transmission_pattern,
        bits: "01",
        repeat: false,
      },
    },
    times: [0, 0.9, 1.5, 1.65, 1.7, 1.75, 2.1].map((t) => t * 1e-9),
    values: [0, 0, 0, 3, 1, 3, 3],
    low: 0.8,
    high: 2,
  }
  const result = receiverMargin(input)
  assert.equal(result?.missedCenters, 1)
  const window = result?.samplingWindow
  assert.equal(window?.completeBits, 2)
  assert.ok(Math.abs(window!.startSeconds - 0.725e-9) < 1e-18)
  assert.ok(Math.abs(window!.widthSeconds - 0.275e-9) < 1e-18)
  assert.equal(
    receiverMargin({ ...input, values: input.values.map(() => 0) })
      ?.samplingWindow?.widthSeconds,
    0,
  )
  assert.equal(
    receiverMargin({
      ...input,
      times: input.times.slice(0, -1),
      values: input.values.slice(0, -1),
    })?.samplingWindow,
    undefined,
  )
})
