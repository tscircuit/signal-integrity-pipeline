import { test } from "bun:test"
import assert from "node:assert/strict"
import { factorBoundaryMatrix } from "../../../src/rlgc/factor-boundary-matrix"
import { solveBoundarySystem } from "../../../src/rlgc/solve-boundary-system"

test("column units do not determine singularity", () => {
  for (const scale of [1e-30, 1, 1e30]) {
    const factors = factorBoundaryMatrix([
      Float64Array.of(scale, 0),
      Float64Array.of(0, 1),
    ])
    assert.deepEqual(
      solveBoundarySystem({ factors, rightHandSides: [[scale], [1]] }),
      [[1], [1]],
    )
    assert.throws(
      () =>
        factorBoundaryMatrix([
          Float64Array.of(1, scale),
          Float64Array.of(1, scale),
        ]),
      { code: "matrix_zero" },
    )
  }
})
