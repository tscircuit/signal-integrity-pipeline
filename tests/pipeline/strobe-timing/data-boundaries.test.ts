import { test } from "bun:test"
import assert from "node:assert/strict"
import { strobeTiming } from "../../../src/pipeline/strobe-timing"
import { strobeInput } from "../../fixtures/strobe-input"

test("a rising clock crossing measures both data boundaries", async () => {
  const input = await strobeInput()
  const timing = strobeTiming(input)
  assert.equal(timing?.completeEdges, 1)
  assert.ok(Math.abs(timing!.minimumBeforeSeconds! - 0.4e-9) < 1e-18)
  assert.ok(Math.abs(timing!.minimumAfterSeconds! - 0.4e-9) < 1e-18)
})
