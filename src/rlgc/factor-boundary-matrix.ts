import type { BoundaryFactors } from "./boundary-factors"
import { fail } from "./diagnostics"

/** Factor a copy of the boundary matrix. */
export function factorBoundaryMatrix(
  boundaryMatrix: Float64Array[],
): BoundaryFactors {
  const matrix = boundaryMatrix.map((row) => row.slice())
  const n = matrix.length
  // Track each column's original scale. A small unit alone does not
  // indicate singularity. Compare the pivot to accumulated rounding.
  const scales = new Float64Array(n)
  for (const row of matrix)
    for (let j = 0; j < n; j++)
      scales[j] = Math.max(scales[j], Math.abs(row[j]))
  const swaps = new Int32Array(n)
  for (let k = 0; k < n; k++) {
    let pivot = k
    for (let i = k + 1; i < n; i++) {
      if (Math.abs(matrix[i][k]) > Math.abs(matrix[pivot][k])) pivot = i
    }
    const pivotCoefficient = matrix[pivot][k]
    // Each previous elimination multiplies and subtracts. gamma(2k)
    // is a resolution screen, not a bound on LU growth or conditioning.
    const rounding = k * Number.EPSILON
    if (
      !Number.isFinite(pivotCoefficient) ||
      Math.abs(pivotCoefficient) <= scales[k] * (rounding / (1 - rounding))
    ) {
      fail({
        code: "matrix_zero",
        text: "Singular cross-section boundary matrix",
      })
    }
    swaps[k] = pivot
    const row = matrix[k]
    matrix[k] = matrix[pivot]
    matrix[pivot] = row
    const pivotRow = matrix[k]
    for (let i = k + 1; i < n; i++) {
      const target = matrix[i]
      const factor = target[k] / pivotCoefficient
      target[k] = factor
      // Work on four independent columns per loop without reordering any dot product.
      let j = k + 1
      for (; j + 3 < n; j += 4) {
        target[j] -= factor * pivotRow[j]
        target[j + 1] -= factor * pivotRow[j + 1]
        target[j + 2] -= factor * pivotRow[j + 2]
        target[j + 3] -= factor * pivotRow[j + 3]
      }
      for (; j < n; j++) target[j] -= factor * pivotRow[j]
    }
  }
  return { matrix, swaps }
}
