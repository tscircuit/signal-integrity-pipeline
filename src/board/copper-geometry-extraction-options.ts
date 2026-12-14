import type { Scope } from "../model"
import type { CircuitJson } from "./schema"

/** Board records and the copper scope selected for extraction. */
export interface CopperGeometryExtractionOptions {
  referenceEdgeLimitMm?: number
  copperConductivitySm: number
  circuit: CircuitJson
  copperScope: Scope
}
