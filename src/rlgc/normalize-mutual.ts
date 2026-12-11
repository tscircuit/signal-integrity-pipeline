/** Compute the dimensionless magnitude of the mutual between two conductors. */
export function normalizeMutual(
  matrix: readonly (readonly number[])[],
): number {
  return Math.abs(matrix[0][1]) / Math.sqrt(matrix[0][0] * matrix[1][1])
}
