import type { RlgcMatrices } from "./cross-section"
import { normalizeMutual } from "./normalize-mutual"
import type { PairCoupling } from "./pair-coupling"

/** A pair is coupled when either normalized mutual reaches 0.5%. */
export const COUPLING_THRESHOLD = 0.005

/** Report a joint matrix entry or screen an isolated pair in standard mode. */
export function screenWirePair({
  wireSectionIndex,
  wireIndices,
  rlgcMatrices,
  jointPositions,
}: {
  wireSectionIndex: number
  wireIndices: PairCoupling["wireIndices"]
  rlgcMatrices: RlgcMatrices
  jointPositions?: readonly [number, number]
}): PairCoupling {
  const normalizedMutualCapacitance = normalizeMutual({
    positions: jointPositions,
    matrix: rlgcMatrices.capacitanceFaradsPerMeter,
  })
  const normalizedMutualInductance = normalizeMutual({
    positions: jointPositions,
    matrix: rlgcMatrices.externalInductanceHenriesPerMeter,
  })
  return {
    wireSectionIndex,
    wireIndices,
    normalizedMutualCapacitance,
    normalizedMutualInductance,
    isCoupled:
      jointPositions !== undefined ||
      Math.max(normalizedMutualCapacitance, normalizedMutualInductance) >=
        COUPLING_THRESHOLD,
  }
}
