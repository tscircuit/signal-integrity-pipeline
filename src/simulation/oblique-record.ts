import type { ObliqueCandidate, ObliqueEncounter } from "./route-oblique-shared"

/** An encounter charged with the surrogate capacitance. */
type ChargedEncounter = ObliqueEncounter & { capacitanceF: number }

/** The surrogate record of a candidate charged over `lengthMm`. */
export function obliqueRecord({
  candidate,
  lengthMm,
  capacitanceF,
}: {
  candidate: ObliqueCandidate
  lengthMm: number
  capacitanceF: number
}): ChargedEncounter {
  const { firstWire, secondWire, angleSine, distanceMm, first, second } =
    candidate
  return {
    wires: [firstWire.wireIndex, secondWire.wireIndex],
    policy: "local parallel electrostatic surrogate; magnetic term omitted",
    angleSine,
    distanceMm,
    lengthMm,
    capacitanceF,
    nodePlacementErrorMm: [first.errorMm, second.errorMm],
  }
}
