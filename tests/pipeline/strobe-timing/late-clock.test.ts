import { test } from "bun:test"
import assert from "node:assert/strict"
import { strobeTiming } from "../../../src/pipeline/strobe-timing"
import { routedVisualFixture } from "../../fixtures/routed-visual"

test("a late first rise can identify bit one only before the second rising command", async () => {
  const { root } = await routedVisualFixture()
  const [plan] = root.experimentsAfter("TransientChannelSimulationPlanSolver")
  const drive = plan.controls[plan.id].stimuli[0]
  const input = {
    clockProbe: "DQS",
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
    times: [0, 1.5, 2.2, 2.4, 2.7, 2.9, 3.2, 3.4, 3.7, 3.9, 4.2, 4.4, 4.5].map(
      (t) => t * 1e-9,
    ),
    clock: [0, 0, 0, 0, 0, 2, 2, 2, 2, 0, 0, 0, 0],
    data: [0, 0, 0, 2, 2, 2, 2, 0, 0, 0, 0, 2, 2],
    low: 0.5,
    high: 1.5,
    clockGuides: { low: 0.5, high: 1.5 },
  }
  const late = strobeTiming(input)
  assert.equal(late?.ambiguousEdges, 0)
  assert.equal(late?.completeEdges, 2)
  assert.equal(late?.missedEdges, 0)
  assert.ok(Math.abs(late!.minimumBeforeSeconds! - 0.45e-9) < 1e-18)
  assert.ok(Math.abs(late!.minimumAfterSeconds! - 0.45e-9) < 1e-18)
  assert.ok(Math.abs(late!.minimumClockDelaySeconds! - 1.3e-9) < 1e-18)
  const skewed = strobeTiming({
    ...input,
    times: input.times.map((t, i) => {
      if (i === 8 || i === 9) return t + 40e-12
      return t
    }),
  })
  assert.ok(Math.abs(skewed!.maximumClockDelaySeconds! - 1.34e-9) < 1e-18)
  assert.ok(Math.abs(skewed!.peakToPeakClockDelaySeconds! - 40e-12) < 1e-18)
  const crossingBoundary = strobeTiming({
    ...input,
    times: [
      0, 1.5, 1.9, 2.1, 2.41, 2.61, 2.9, 3.1, 3.39, 3.59, 3.9, 4.1, 4.41, 4.61,
      5.5,
    ].map((t) => t * 1e-9),
    data: [0, 0, 0, 2, 2, 2, 2, 0, 0, 0, 0, 2, 2, 2, 2],
    clock: [0, 0, 0, 0, 0, 2, 2, 2, 2, 0, 0, 0, 0, 2, 2],
  })
  assert.equal(crossingBoundary?.ambiguousEdges, 0)
  assert.equal(crossingBoundary?.completeEdges, 3)
  assert.ok(
    Math.abs(crossingBoundary!.peakToPeakClockDelaySeconds! - 20e-12) < 1e-18,
  )
  for (const clock of [
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2],
    [0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2],
    [0, 0, 0, 0, 0, 2, 0, 2, 2, 0, 0, 0, 0],
    input.clock.map((v) => 2 - v),
  ]) {
    const invalid = strobeTiming({ ...input, clock })
    assert.ok(invalid?.ambiguousEdges)
    assert.equal(invalid?.maximumClockDelaySeconds, undefined)
    assert.equal(invalid?.minimumBeforeSeconds, undefined)
  }
})
