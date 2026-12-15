import { test } from "bun:test"
import assert from "node:assert/strict"
import { assertMatrixPassive } from "../../../src/rlgc/assert-matrix-passive"

test("accepts a loss null space with a near-zero positive pivot", () => {
  // Negative determinant despite an absolute error far below 1e-9.
  assert.throws(
    () =>
      assertMatrixPassive({
        matrix: [
          [1e-24, 2e-10],
          [2e-10, 1],
        ],
      }),
    { code: "passivity" },
  )
  // A genuinely positive semidefinite matrix can have a small pivot with finite coupling.
  assertMatrixPassive({
    matrix: [
      [1e-12, 1e-6],
      [1e-6, 1],
    ],
  })
})
