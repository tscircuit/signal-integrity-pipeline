import { test } from "bun:test"
import assert from "node:assert/strict"
import { viaGrid } from "../../../../src/simulation/transitions/via-grid"

test("a grading guide cannot split an almost coincident dielectric boundary", () => {
  const edges = [0, 0.1 + 0.2, 1]
  const reference = viaGrid({ edges, count: 12 })
  assert.deepEqual(viaGrid({ edges, guides: [0.3], count: 12 }), reference)
  assert.ok(reference.includes(edges[1]))
})
