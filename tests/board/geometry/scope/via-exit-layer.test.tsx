import { test } from "bun:test"
import assert from "node:assert/strict"
import { scopeFor, viaApproach } from "../../../fixtures/copper-scope-board"

test("the projected exit route enters scope across layers", async () => {
  const circuit = await viaApproach({
    explicitWire: false,
    selectedLayer: "top",
    exitToLeft: true,
  })
  const scope = scopeFor({ circuit })
  assert.equal(scope.extractedPcbTraceIds.length, 2)
})
