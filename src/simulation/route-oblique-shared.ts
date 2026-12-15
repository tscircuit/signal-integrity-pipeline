import type { TraceWire } from "../board"
import type { CrossSection, Rlgc } from "../model"

/** An electrical ladder node and its distance from the requested position in millimetres. */
type NearestRouteNode = {
  node: string
  errorMm: number
}

/** Report one pair of wires considered by the oblique approximation. */
interface ObliqueEncounter {
  wires: [TraceWire["wireIndex"], TraceWire["wireIndex"]]
  policy: string
  distanceMm: number
  references?: Rlgc["solvedWireSections"][number]["references"]
  angleSine?: number
  lengthMm?: number
  capacitanceF?: number
  nodePlacementErrorMm?: [first: number, second: number]
}

/** An unshielded encounter waiting for its share of the two wires' length. */
interface ObliqueCandidate {
  recordIndex: number
  firstWire: TraceWire
  secondWire: TraceWire
  angleSine: number
  distanceMm: number
  /** The encounter's own length limit: the shorter wire, or the crossing window. */
  lengthLimitMm: number
  crossingArmMm?: number
  section: CrossSection
  first: NearestRouteNode
  second: NearestRouteNode
}

export type { NearestRouteNode, ObliqueCandidate, ObliqueEncounter }
