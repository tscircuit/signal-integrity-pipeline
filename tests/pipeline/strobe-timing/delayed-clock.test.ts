import { test } from "bun:test"
import assert from "node:assert/strict"
import { strobeTiming } from "../../../src/pipeline/strobe-timing"
import { strobeInput } from "../../fixtures/strobe-input"

test("two delayed clock swings still qualify in their launch intervals", async () => {
  const input = await strobeInput()
  const delayed = strobeTiming({
    ...input,
    times: [0, 1.5, 2.25, 2.5, 2.6, 3.25, 3.5, 3.6, 4].map((t) => t * 1e-9),
    clock: [0, 0, 0, 1.4, 2, 2, 0.6, 0, 0],
    data: [0, 0, 2, 2, 2, 0, 0, 0, 0],
  })
  assert.equal(delayed?.completeEdges, 2)
  assert.equal(delayed?.ambiguousEdges, 0)
  assert.equal(delayed?.missedEdges, 0)
})
