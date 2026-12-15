import type { Copper } from "../model"
import type { TraceWire, WireSection } from "./copper-geometry-types"

/** Ignore negligible intervals and treat adjacent boundaries within this tolerance as coincident. */
const SECTION_TOLERANCE_MM = 1e-6

type ReferenceProfileKey = string

type SectionKey = string

type SectionSweepGeometry = Pick<
  Copper,
  "wires" | "pours" | "stackup" | "referenceEdgeLimitMm"
>

/** Wires sharing the same physical reference profile along one interval. */
interface SectionProfile {
  wires: TraceWire[]
  references: WireSection["references"]
}

export {
  type SectionSweepGeometry,
  type SectionProfile,
  type ReferenceProfileKey,
  SECTION_TOLERANCE_MM,
  type SectionKey,
}
