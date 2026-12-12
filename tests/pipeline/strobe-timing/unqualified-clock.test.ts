import { test } from "bun:test"
import assert from "node:assert/strict"
import { commonStrobe } from "../../../src/pipeline/common-strobe"
import { strobeTiming } from "../../../src/pipeline/strobe-timing"
import { routedVisualFixture } from "../../fixtures/routed-visual"

test("a 2 mV zero crossing cannot certify receiver timing without a swing threshold", async () => {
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
    times: [0, 1, 1.6, 1.8, 2, 2.5].map((t) => t * 1e-9),
    clock: [-1, -1, -1, 1, 1, 1].map((v) => v * 0.001),
    data: [0, 0, 1.7, 1.9, 2, 0],
    low: 0.5,
    high: 1.5,
  }
  const diagnostic = strobeTiming(input)
  assert.equal(diagnostic?.clockCheck, "zero-crossing-only")
  assert.equal(diagnostic?.completeEdges, 1)
  assert.equal(commonStrobe([diagnostic, diagnostic, diagnostic]), undefined)
  assert.equal(diagnostic?.minimumBeforeSeconds, undefined)
  assert.equal(diagnostic?.minimumAfterSeconds, undefined)
  assert.equal(diagnostic?.minimumDataMarginV, undefined)
  const clockGuides = { low: -0.35, high: 0.35, differential: true }
  const weak = strobeTiming({ ...input, clockGuides })
  assert.equal(weak?.ambiguousEdges, 1)
  assert.equal(weak?.minimumDataMarginV, undefined)
  const qualified = {
    ...input,
    clockGuides,
    clock: input.clock.map((v) => v * 500),
  }
  const good = strobeTiming(qualified)
  assert.ok(Math.abs(good!.minimumDataMarginV! - 0.3) < 1e-12)
  const miss = strobeTiming({
    ...qualified,
    data: input.data.map((v) => v - 0.4),
  })
  assert.equal(miss?.missedEdges, 1)
  assert.ok(Math.abs(miss!.minimumDataMarginV! + 0.1) < 1e-12)
  assert.equal(miss?.minimumBeforeSeconds, undefined)
})
