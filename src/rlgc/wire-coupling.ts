import type { RlgcMatrices } from "./cross-section"
import { normalizeMutual } from "./normalize-mutual"
import type { PairCoupling } from "./pair-coupling"

/** A pair is coupled when either normalized mutual reaches 0.5%. */
export const COUPLING_THRESHOLD = 0.005

/** Screen a pair with the same inclusive threshold for electric and magnetic coupling. */
export function screenWirePair({
  wireSectionIndex,
  wireIndices,
  rlgcMatrices,
}: {
  wireSectionIndex: number
  wireIndices: PairCoupling["wireIndices"]
  rlgcMatrices: RlgcMatrices
}): PairCoupling {
  const normalizedMutualCapacitance = normalizeMutual(
    rlgcMatrices.capacitanceFaradsPerMeter,
  )
  const normalizedMutualInductance = normalizeMutual(
    rlgcMatrices.externalInductanceHenriesPerMeter,
  )
  return {
    wireSectionIndex,
    wireIndices,
    normalizedMutualCapacitance,
    normalizedMutualInductance,
    isCoupled:
      Math.max(normalizedMutualCapacitance, normalizedMutualInductance) >=
      COUPLING_THRESHOLD,
  }
}
