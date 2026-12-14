import type { RlgcMatrices } from "./cross-section"
import { normalizeMutual } from "./normalize-mutual"
import type { PairCoupling } from "./pair-coupling"

/** Read both mutuals from the matrix used in the circuit. */
export function wireCoupling({
  wireSectionIndex,
  wireIndices,
  rlgcMatrices,
  jointPositions,
}: {
  wireSectionIndex: number
  wireIndices: PairCoupling["wireIndices"]
  rlgcMatrices: RlgcMatrices
  jointPositions: readonly [number, number]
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
    isCoupled: true,
  }
}
