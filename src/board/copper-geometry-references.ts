import { getWirePoint } from "./copper/get-wire-point"
import { getWireReferenceSurfaces } from "./copper/get-wire-reference-surfaces"
import type { LongitudinalInterval } from "./copper/longitudinal-interval"
import type { PourSurface } from "./copper/pour-surface"
import type { ReferenceGeometry } from "./copper/reference-geometry"
import type { ReferenceSurface, TraceWire } from "./copper-geometry-types"
import { findEdgeReference } from "./find-edge-reference"
import { polygonContains } from "./geometry/polygon"

/** Find the nearest occupied reference surface above and below the wire. */
export function findWireReferences({
  geometry,
  wire,
  positionMm,
  interval,
}: {
  geometry: ReferenceGeometry
  wire: TraceWire
  positionMm: number
  interval?: LongitudinalInterval
}): ReferenceSurface[] {
  const point = getWirePoint({ wire, positionMm })
  const { signal, surfaces } = getWireReferenceSurfaces({ geometry, wire })
  let above: PourSurface | undefined
  let below: PourSurface | undefined
  for (const surface of surfaces) {
    if (!polygonContains({ point, polygon: surface.pour.polygon })) continue
    if (surface.isAboveSignal) {
      if (!above || surface.verticalGapMm < above.verticalGapMm) above = surface
    } else if (!below || surface.verticalGapMm < below.verticalGapMm) {
      below = surface
    }
  }
  const occupied: ReferenceSurface[] = []
  if (below) occupied.push(below.reference)
  if (above) occupied.push(above.reference)
  const limitMm = geometry.referenceEdgeLimitMm
  if (occupied.length || limitMm === undefined) return occupied
  return findEdgeReference({ limitMm, point, surfaces, signal, wire, interval })
}
