import { test } from "bun:test"
import assert from "node:assert/strict"
import { strobeTiming } from "../../../src/pipeline/strobe-timing"
import { strobeInput } from "../../fixtures/strobe-input"

test("a single midpoint sample resolves an edge while a falling plateau does not", async () => {
  const input = await strobeInput()
  const timing = strobeTiming({
    ...input,
    times: [0, 1.5, 1.7, 1.9, 2.5, 2.6, 2.8, 3, 3.6].map((t) => t * 1e-9),
    clock: [0, 0, 1, 2, 2, 1, 1, 0, 0],
    data: [0, 2, 2, 2, 0, 0, 0, 0, 0],
  })
  assert.equal(timing?.completeEdges, 2)
  assert.deepEqual(timing?.ambiguousBits, [2])
  assert.equal(timing?.minimumBeforeSeconds, undefined)
})
