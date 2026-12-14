import { test } from "bun:test"
import assert from "node:assert/strict"
import { strobeTiming } from "../../../src/pipeline/strobe-timing"
import { strobeInput } from "../../fixtures/strobe-input"

test("data stuck low misses the expected high bit and withholds the after time", async () => {
  const input = await strobeInput()
  const missed = strobeTiming({ ...input, data: input.data.map(() => 0) })
  assert.equal(missed?.missedEdges, 1)
  assert.equal(missed?.minimumAfterSeconds, undefined)
})
