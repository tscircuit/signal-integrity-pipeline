import { hypotenuse } from "../kernel"
import { containsReferenceInterval } from "./copper/contains-reference-interval"
import type { LongitudinalInterval } from "./copper/longitudinal-interval"
import { measurePourBoundsGapMm } from "./copper/measure-pour-bounds-gap-mm"
import { measurePourGapMm } from "./copper/measure-pour-gap-mm"
import type { PourSurface } from "./copper/pour-surface"
import {
  getEdgeCoverage,
  MAX_REFERENCE_EDGE_DISTANCE_MM,
} from "./copper-geometry-reference-range"
import type { ReferenceCandidate } from "./copper-geometry-references-shared"
import type { ReferenceSurface, TraceWire } from "./copper-geometry-types"
import type { CopperPoint } from "./geometry/types"
import type { CopperLayer } from "./stackup"

/** Find the nearest reference edge when the centerline crosses no reference copper. */
export function findEdgeReference({
  point,
  surfaces,
  signal,
  wire,
  interval,
}: {
  point: CopperPoint
  surfaces: PourSurface[]
  signal: CopperLayer
  wire: TraceWire
  interval?: LongitudinalInterval
}): ReferenceSurface[] {
  let nearest: ReferenceCandidate | undefined
  for (const surface of surfaces) {
    const { reference, pour, verticalGapMm, isAboveSignal } = surface
    // The bounding-box gap never exceeds the edge gap, so this only skips pours already out of range.
    if (
      measurePourBoundsGapMm({ point, pour }) >= MAX_REFERENCE_EDGE_DISTANCE_MM
    )
      continue
    const lateralGapMm = measurePourGapMm({ point, pour })
    const distanceMm = hypotenuse(verticalGapMm, lateralGapMm)
    if (distanceMm >= MAX_REFERENCE_EDGE_DISTANCE_MM) continue
    if (nearest && nearest.distanceMm <= distanceMm) continue
    if (
      interval &&
      !getEdgeCoverage({ wire, pour, verticalGapMm }).some((coverage) =>
        containsReferenceInterval({ coverage, interval }),
      )
    )
      continue
    let surfaceZMm = signal.zMinMm - distanceMm
    if (isAboveSignal) surfaceZMm = signal.zMaxMm + distanceMm
    nearest = {
      reference: { ...reference, surfaceZMm, lateralGapMm },
      distanceMm,
    }
  }
  if (!nearest) return []
  return [nearest.reference]
}
