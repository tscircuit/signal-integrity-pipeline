import assert from "node:assert/strict"
import type { RoutedChannelSimulationView } from "../../src/pipeline"

/** Check the same receiver thresholds and timing window at the pin and die. */
export function assertDdrReceiverSwing(
  channel: RoutedChannelSimulationView,
): void {
  assert.deepEqual(
    channel.measurements.find((m) => m.name === "DIE_RAIL_0_0")?.railRange,
    { lowV: 1.425, highV: 1.575, outside: false },
  )
  for (const suffix of ["", "_DIE"]) {
    const clock = channel.measurements.find((m) => m.name === `DQS_0${suffix}`)
    assert.equal(clock?.guides?.low, -0.35)
    assert.equal(clock?.guides?.high, 0.35)
    assert.ok(clock?.margin?.sampledBits)
    const timing = channel.measurements.find(
      (m) => m.name === `DATA_0${suffix}`,
    )?.strobe
    assert.equal(timing?.clockProbe, `DQS_0${suffix}`)
    assert.equal(timing?.clockCheck, "differential-swing")
    assert.equal(timing?.differentialThresholdV, 0.35)
    assert.equal(timing?.completeEdges, 14)
    assert.equal(timing?.ambiguousEdges, 0)
    assert.equal(timing?.missedEdges, 0)
    for (const t of [timing?.minimumBeforeSeconds, timing?.minimumAfterSeconds])
      assert.ok(t && t > 0.3e-9 && t < 0.9e-9)
  }
}
