import { test } from "bun:test"
import assert from "node:assert/strict"
import { strobeTiming } from "../../../src/pipeline/strobe-timing"
import { routedVisualFixture } from "../../fixtures/routed-visual"

test("clock crossings measure both data boundaries and withhold a ringing, absent or mistimed edge", async () => {
  const { root } = await routedVisualFixture()
  const [plan] = root.experimentsAfter("TransientChannelSimulationPlanSolver")
  const drive = plan.controls[plan.id].stimuli[0]
  const input = {
    clockProbe: "clock",
    stimulus: {
      ...drive,
      bit_duration_ms: 1e-6,
      start_time_ms: 0,
      transmission_pattern: {
        ...drive.transmission_pattern,
        bits: "01",
        repeat: true,
      },
    },
    times: [0, 1, 1.4, 1.6, 1.8, 1.9, 2, 2.4, 2.5].map((t) => t * 1e-9),
    clock: [0, 0, 0, 0, 2, 2, 2, 2, 2],
    data: [0, 0, 2, 2, 2, 2, 2, 0, 0],
    low: 0.5,
    high: 1.5,
    clockGuides: { low: 0.5, high: 1.5 },
  }
  const timing = strobeTiming(input)
  assert.equal(timing?.completeEdges, 1)
  assert.ok(Math.abs(timing!.minimumBeforeSeconds! - 0.4e-9) < 1e-18)
  assert.ok(Math.abs(timing!.minimumAfterSeconds! - 0.4e-9) < 1e-18)
  for (const clock of [
    input.clock.map(() => 0),
    input.clock.map((x) => 0.999 + x * 0.001),
    [0, 0, 0, 0, 2, 0, 2, 2, 2],
    input.clock.map((x) => 2 - x),
  ]) {
    const invalid = strobeTiming({ ...input, clock })
    assert.equal(invalid?.ambiguousEdges, 1)
    assert.equal(invalid?.minimumBeforeSeconds, undefined)
  }
  const delayed = strobeTiming({
    ...input,
    times: [0, 1.5, 2.25, 2.5, 2.6, 3.25, 3.5, 3.6, 4].map((t) => t * 1e-9),
    clock: [0, 0, 0, 1.4, 2, 2, 0.6, 0, 0],
    data: [0, 0, 2, 2, 2, 0, 0, 0, 0],
  })
  assert.equal(delayed?.completeEdges, 2)
  assert.equal(delayed?.ambiguousEdges, 0)
  assert.equal(delayed?.missedEdges, 0)
  const tail = strobeTiming({
    ...input,
    times: [0, 1, 1.7, 1.9, 2.3, 2.5].map((t) => t * 1e-9),
    clock: [0, 0, 0, 0, 1, 2],
    data: [0, 0, 0, 2, 2, 2],
  })
  assert.equal(tail?.truncatedAfter, true)
  assert.equal(tail?.minimumAfterSeconds, undefined)
  assert.ok(Math.abs(tail!.minimumBeforeSeconds! - 0.45e-9) < 1e-18)
  const missed = strobeTiming({ ...input, data: input.data.map(() => 0) })
  assert.equal(missed?.missedEdges, 1)
  assert.equal(missed?.minimumAfterSeconds, undefined)
})
