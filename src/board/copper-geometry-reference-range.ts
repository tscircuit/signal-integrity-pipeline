import { computeEdgeCoverage } from "./compute-edge-coverage"
import type { LongitudinalInterval } from "./copper/longitudinal-interval"
import type { ReferencePour, TraceWire } from "./copper-geometry-types"

/** Coverage depends only on the wire, the pour, their vertical gap and the declared limit, so it is reused across intervals. */
const edgeCoverageCache = new WeakMap<
  TraceWire,
  WeakMap<ReferencePour, Map<string, LongitudinalInterval[]>>
>()

/** Ranges where a pour's edge is within the combined lateral and vertical limit. */
export function getEdgeCoverage({
  wire,
  pour,
  limitMm,
  verticalGapMm,
}: {
  wire: TraceWire
  pour: ReferencePour
  limitMm: number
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
  const key = JSON.stringify([verticalGapMm, limitMm])
  let coverage = byGap.get(key)
  if (!coverage) {
    coverage = computeEdgeCoverage({ limitMm, wire, pour, verticalGapMm })
    byGap.set(key, coverage)
  }
  return coverage
}
