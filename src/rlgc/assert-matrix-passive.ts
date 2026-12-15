import type { Matrix } from "../kernel"
import { calculateReciprocityResidual } from "./calculate-reciprocity-residual"
import { fail } from "./diagnostics"

/** Reject nonphysical matrices before frequency interpolation; permit exact lossless null spaces. */
export function assertMatrixPassive({
  matrix,
  isStrict = false,
}: {
  matrix: Matrix
  isStrict?: boolean
}): void {
  const size = matrix.length
  let largest = -Infinity
  for (const row of matrix) {
    for (const coefficient of row) {
      largest = Math.max(largest, Math.abs(coefficient))
    }
  }
  if (!Number.isFinite(largest))
    fail({ code: "matrix_format", text: "Nonfinite cross-section coefficient" })
  if (calculateReciprocityResidual(matrix) !== 0)
    fail({
      code: "reciprocity",
      text: "Cross-section passivity requires a symmetric matrix",
    })
  if (largest === 0) {
    if (!isStrict) return
    fail({ code: "passivity", text: "Strict field energy cannot be zero" })
  }
  const factor = matrix.map((row) => row.map(() => 0))
  for (let i = 0; i < size; i++) {
    for (let j = 0; j <= i; j++) {
      let coefficient = matrix[i][j] / largest
      for (let k = 0; k < j; k++) coefficient -= factor[i][k] * factor[j][k]
      if (i === j) {
        if (
          !Number.isFinite(coefficient) ||
          coefficient < 0 ||
          (isStrict && coefficient === 0)
        ) {
          fail({
            code: "passivity",
            text: "Cross-section matrix has nonpositive field energy; refine the mesh",
          })
        }
        factor[i][j] = Math.sqrt(coefficient)
        continue
      }
      if (factor[j][j]) {
        factor[i][j] = coefficient / factor[j][j]
        continue
      }
      if (coefficient !== 0)
        fail({
          code: "passivity",
          text: "Cross-section loss matrix has an invalid null space",
        })
    }
  }
}
