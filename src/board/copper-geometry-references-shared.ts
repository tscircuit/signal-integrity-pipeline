import type { ReferenceSurface } from "./copper-geometry-types"

/** A reference candidate with the actual distance used to select it. */
interface ReferenceCandidate {
  reference: ReferenceSurface
  distanceMm: number
}

export type { ReferenceCandidate }
