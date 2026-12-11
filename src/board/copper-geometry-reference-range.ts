import { computeEdgeCoverage } from "./compute-edge-coverage"
import type { LongitudinalInterval } from "./copper/longitudinal-interval"
import type { ReferencePour, TraceWire } from "./copper-geometry-types"

/** Coverage depends only on the wire, the pour and their vertical gap, so it is reused across intervals. */
const edgeCoverageCache = new WeakMap<
  TraceWire,
  WeakMap<ReferencePour, Map<number, LongitudinalInterval[]>>
>()

/** Ranges where a pour's edge is within the combined lateral and vertical limit. */
export function getEdgeCoverage({
  wire,
  pour,
  verticalGapMm,
}: {
  wire: TraceWire
  pour: ReferencePour
  verticalGapMm: number
}): LongitudinalInterval[] {
  let byPour = edgeCoverageCache.get(wire)
  if (!byPour) {
    byPour = new WeakMap()
    edgeCoverageCache.set(wire, byPour)
  }
  let byGap = byPour.get(pour)
  if (!byGap) {
    byGap = new Map()
    byPour.set(pour, byGap)
  }
  let coverage = byGap.get(verticalGapMm)
  if (!coverage) {
    coverage = computeEdgeCoverage({ wire, pour, verticalGapMm })
    byGap.set(verticalGapMm, coverage)
  }
  return coverage
}

export { MAX_REFERENCE_EDGE_DISTANCE_MM } from "./reference-edge-distance"
