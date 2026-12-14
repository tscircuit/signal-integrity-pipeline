import { test } from "bun:test"
import assert from "node:assert/strict"
import { scopeFor, viaApproach } from "../../../fixtures/copper-scope-board"

test("adding an entry point preserves projected neighbours", async () => {
  const explicit = scopeFor({
    circuit: await viaApproach({ explicitWire: true }),
  })
  const implicit = scopeFor({
    circuit: await viaApproach({ explicitWire: false }),
  })
  assert.equal(explicit.extractedPcbTraceIds.length, 2)
  assert.deepEqual(implicit.extractedPcbTraceIds, explicit.extractedPcbTraceIds)
})
