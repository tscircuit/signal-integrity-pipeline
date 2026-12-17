import { test } from "bun:test"
import assert from "node:assert/strict"
import { layeredDriverBranch } from "../../fixtures/topology-contact-board"
import { validate } from "../../fixtures/validate-topology-board"

test("a branch on one driver layer is accepted when its other terminal is isolated", async () => {
  const board = await layeredDriverBranch()
  assert.doesNotThrow(() => validate(board))
})
