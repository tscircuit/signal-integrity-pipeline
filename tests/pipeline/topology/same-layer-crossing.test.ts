import { test } from "bun:test"
import assert from "node:assert/strict"
import { crossingRoute } from "../../fixtures/topology-board"
import { validate } from "../../fixtures/validate-topology-board"

test("a same-layer crossing between route vertices closes a copper loop", async () => {
  const board = await crossingRoute()
  assert.throws(() => validate(board), {
    code: "channel_fanout",
    message: /routed copper forms a loop/,
  })
})
