import type { SourceTrace } from "circuit-json"
import type { PcbTraceId, SourceTraceId } from "../ids"
import type { CopperBox } from "./copper-box"

/** Ports and nets associated with PCB traces and their routed vias. */
interface CopperAssociations {
  sources: Map<SourceTraceId, SourceTrace>
  traceSources: Map<PcbTraceId, SourceTraceId | undefined>
}

/** Bounds of the channel copper and the maximum nearby XY gap. */
interface CopperProximity {
  channelBoxes: CopperBox[]
  nearbyGapMm: number
}

export type { CopperAssociations, CopperProximity }
