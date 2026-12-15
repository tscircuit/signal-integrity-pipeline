import type { Copper, Rlgc } from "../model"
import type { ObliqueCandidate } from "./route-oblique-shared"
import { sectionFacedLengths } from "./section-faced-lengths"

/**
 * Give each encounter, nearest first, the length both wires still have free
 * to face the other trace. A wire faces another trace over at most its own
 * length, so finely segmented arcs cannot multiply the coupling.
 */
export function allotObliqueLengths({
  geometry,
  extracted,
  candidates,
}: {
  geometry: Copper
  extracted: Rlgc
  candidates: readonly ObliqueCandidate[]
}): number[] {
  const faced = sectionFacedLengths({ geometry, extracted })
  const nearestFirst = [...candidates.keys()].sort(
    (a, b) => candidates[a].distanceMm - candidates[b].distanceMm,
  )
  const lengthsMm = candidates.map(() => 0)
  for (const index of nearestFirst) {
    const { firstWire, secondWire, lengthLimitMm } = candidates[index]
    const firstFacedMm =
      faced[firstWire.wireIndex][secondWire.sourceTraceId] ?? 0
    const secondFacedMm =
      faced[secondWire.wireIndex][firstWire.sourceTraceId] ?? 0
    const lengthMm = Math.min(
      lengthLimitMm,
      firstWire.longitudinalMaxMm - firstWire.longitudinalMinMm - firstFacedMm,
      secondWire.longitudinalMaxMm -
        secondWire.longitudinalMinMm -
        secondFacedMm,
    )
    // One relative spacing per operand in (end - start) - faced. A
    // remainder this small cannot reliably distinguish unused copper.
    const spacingMm =
      Number.EPSILON *
      Math.max(
        Math.abs(firstWire.longitudinalMaxMm) +
          Math.abs(firstWire.longitudinalMinMm) +
          firstFacedMm,
        Math.abs(secondWire.longitudinalMaxMm) +
          Math.abs(secondWire.longitudinalMinMm) +
          secondFacedMm,
      )
    if (lengthMm <= spacingMm) continue
    lengthsMm[index] = lengthMm
    faced[firstWire.wireIndex][secondWire.sourceTraceId] =
      firstFacedMm + lengthMm
    faced[secondWire.wireIndex][firstWire.sourceTraceId] =
      secondFacedMm + lengthMm
  }
  return lengthsMm
}
