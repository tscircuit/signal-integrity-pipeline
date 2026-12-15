import { test } from "bun:test"
import assert from "node:assert/strict"
import { strobeTiming } from "../../../src/pipeline/strobe-timing"
import { strobeInput } from "../../fixtures/strobe-input"

test("a flat differential clock crossing cannot establish hold time", async () => {
  const input = await strobeInput()
  const timing = strobeTiming({
    ...input,
    times: [0, 1.5, 1.6, 1.8, 1.95, 2, 2.7].map((t) => t * 1e-9),
    clock: [-0.2, -0.2, 0, 0, 0, 0.2, 0.2],
    clockGuides: { low: -0.1, high: 0.1, differential: true },
    data: [0, 2, 2, 2, 0.5, 0, 0],
  })
  assert.deepEqual(timing?.ambiguousBits, [1])
  assert.equal(timing?.minimumAfterSeconds, undefined)
  assert.equal(timing?.minimumDataMarginV, undefined)
  assert.equal(timing?.minimumClockDelaySeconds, undefined)
})
