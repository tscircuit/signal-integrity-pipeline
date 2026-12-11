import type { SolvedWireSection } from "../rlgc"
import { matrixInfinityNorm } from "./matrix-infinity-norm"

/** Deliberately conservative modal delay upper bound from matrix infinity norms. */
export function delaySecondsPerMetre(slice: SolvedWireSection): number {
  const inductanceNorm = matrixInfinityNorm(
    slice.rlgcMatrices.externalInductanceHenriesPerMeter,
  )
  const capacitanceNorm = matrixInfinityNorm(
    slice.rlgcMatrices.capacitanceFaradsPerMeter,
  )
  return Math.sqrt(inductanceNorm * capacitanceNorm)
}
