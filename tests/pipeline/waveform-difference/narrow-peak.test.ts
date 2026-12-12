import { test } from "bun:test"
import assert from "node:assert/strict"
import { waveformDifference } from "../../../src/pipeline/waveform-difference"

test("the union of knots catches a peak missed at the original samples", () => {
  const original = { times: [0, 1], values: [0, 1] }
  const dense = { times: [0, 0.25, 0.5, 1], values: [0, 0.25, 0.625, 1] }
  assert.equal(waveformDifference({ sample: original, reference: dense }), 0)
  assert.equal(
    waveformDifference({ sample: dense, reference: original }),
    0.125,
  )
})
