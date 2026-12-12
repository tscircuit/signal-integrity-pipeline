import type { PairCoupling } from "./pair-coupling"
import { COUPLING_THRESHOLD } from "./wire-coupling"

/** Keep the sum of discarded pair strengths below the screen at each wire. Include ties symmetrically. */
export function aggregateCoupling(
  pairs: readonly PairCoupling[],
): PairCoupling[] {
  const rows = new Map<number, number[]>()
  const weak = pairs
    .filter((pair) => !pair.isCoupled)
    .map((pair) => ({
      pair,
      strength: Math.max(
        pair.normalizedMutualCapacitance,
        pair.normalizedMutualInductance,
      ),
    }))
  for (const { pair, strength } of weak) {
    for (const wire of pair.wireIndices) {
      const row = rows.get(wire)
      if (row) row.push(strength)
      else rows.set(wire, [strength])
    }
  }
  const limits = new Map<number, number>()
  for (const [wire, row] of rows) {
    let sum = 0
    for (const strength of row.sort((a, b) => a - b)) {
      sum += strength
      if (sum < COUPLING_THRESHOLD) continue
      limits.set(wire, strength)
      break
    }
  }
  const retained = new Set<PairCoupling>()
  for (const { pair, strength } of weak) {
    if (
      pair.wireIndices.some(
        (wire) => strength >= (limits.get(wire) ?? Infinity),
      )
    )
      retained.add(pair)
  }
  return pairs.map((pair) => {
    if (retained.has(pair)) return { ...pair, isCoupled: true }
    return pair
  })
}
