import type { BoundaryFactors } from "./boundary-factors"
import { fail } from "./diagnostics"

/** A pivot below this magnitude cannot support a stable division in the boundary solve. */
const MIN_PIVOT_MAGNITUDE = 1e-20

/** Factor a copy of the boundary matrix. */
export function factorBoundaryMatrix(
  boundaryMatrix: Float64Array[],
): BoundaryFactors {
  const matrix = boundaryMatrix.map((row) => row.slice())
  const n = matrix.length
  const swaps = new Int32Array(n)
  for (let k = 0; k < n; k++) {
    let pivot = k
    for (let i = k + 1; i < n; i++) {
      if (Math.abs(matrix[i][k]) > Math.abs(matrix[pivot][k])) pivot = i
    }
    const pivotCoefficient = matrix[pivot][k]
    if (
      !Number.isFinite(pivotCoefficient) ||
      Math.abs(pivotCoefficient) < MIN_PIVOT_MAGNITUDE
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
