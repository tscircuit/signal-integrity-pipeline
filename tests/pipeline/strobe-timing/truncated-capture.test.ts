import { test } from "bun:test"
import assert from "node:assert/strict"
import { strobeTiming } from "../../../src/pipeline/strobe-timing"
import { strobeInput } from "../../fixtures/strobe-input"

test("a truncated capture preserves the before time but withholds the after time", async () => {
  const input = await strobeInput()
  const tail = strobeTiming({
    ...input,
    times: [0, 1, 1.7, 1.9, 2.3, 2.5].map((t) => t * 1e-9),
    clock: [0, 0, 0, 0, 1, 2],
    data: [0, 0, 0, 2, 2, 2],
  })
  assert.equal(tail?.truncatedAfter, true)
  assert.equal(tail?.minimumAfterSeconds, undefined)
  assert.ok(Math.abs(tail!.minimumBeforeSeconds! - 0.45e-9) < 1e-18)
})
