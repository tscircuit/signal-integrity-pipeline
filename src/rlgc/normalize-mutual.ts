/** Compute the dimensionless magnitude of the mutual between two conductors. */
export function normalizeMutual({
  matrix,
  positions: [i, j] = [0, 1],
}: {
  matrix: readonly (readonly number[])[]
  positions?: readonly [number, number]
}): number {
  return Math.abs(matrix[i][j]) / Math.sqrt(matrix[i][i] * matrix[j][j])
}
