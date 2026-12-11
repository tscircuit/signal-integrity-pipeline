import type { SolvedWireSection } from "../rlgc"

/** Largest absolute row sum of a per-length matrix. */
export function matrixInfinityNorm(
  matrix: SolvedWireSection["rlgcMatrices"]["externalInductanceHenriesPerMeter"],
): number {
  return Math.max(
    ...matrix.map((row) =>
      row.reduce((total, entry) => total + Math.abs(entry), 0),
    ),
  )
}
