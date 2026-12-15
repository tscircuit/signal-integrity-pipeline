import { test } from "bun:test"
import assert from "node:assert/strict"
import { readPhysics } from "../../examples/read-physics"
import { syntheticPhysics } from "../../examples/synthetic-physics"

test("imported physics neither supplies synthetic defaults nor replaces board data", () => {
  const declared = {
    ...syntheticPhysics,
    referenceEdgeLimitMm: 0.4,
    ibisCorner: "minimum",
  }
  assert.deepEqual(
    JSON.parse(JSON.stringify(readPhysics(JSON.stringify(declared)))),
    declared,
  )
  assert.throws(() => readPhysics("{}"))
  for (const extra of [
    "experiments",
    "circuitJson",
    "ibisSources",
    "material",
  ]) {
    assert.throws(() =>
      readPhysics(JSON.stringify({ ...declared, [extra]: [] })),
    )
  }
})
