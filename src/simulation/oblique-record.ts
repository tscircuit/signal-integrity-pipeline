import type { ObliqueCandidate, ObliqueEncounter } from "./route-oblique-shared"

/** Millimetres in a metre, for converting the integration length. */
const MM_PER_METRE = 1000

/** An encounter charged with the surrogate capacitance. */
type ChargedEncounter = ObliqueEncounter & { capacitanceF: number }

/** The surrogate record of a candidate charged over `lengthMm`. */
export function obliqueRecord({
  candidate,
  lengthMm,
}: {
  candidate: ObliqueCandidate
  lengthMm: number
}): ChargedEncounter {
  const { firstWire, secondWire, angleSine, distanceMm, first, second } =
    candidate
  return {
    wires: [firstWire.wireIndex, secondWire.wireIndex],
    policy: "local parallel electrostatic surrogate; magnetic term omitted",
    angleSine,
    distanceMm,
    lengthMm,
    capacitanceF: (candidate.capacitancePerM * lengthMm) / MM_PER_METRE,
    nodePlacementErrorMm: [first.errorMm, second.errorMm],
  }
}
