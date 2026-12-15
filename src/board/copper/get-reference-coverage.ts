import { getEdgeCoverage } from "../copper-geometry-reference-range"
import type { TraceWire } from "../copper-geometry-types"
import { getWireReferenceSurfaces } from "./get-wire-reference-surfaces"
import type { LongitudinalInterval } from "./longitudinal-interval"
import type { ReferenceGeometry } from "./reference-geometry"

/** The intervals within range of at least one of the wire's reference edges. */
export function getReferenceCoverage({
  geometry,
  wire,
}: {
  geometry: ReferenceGeometry
  wire: TraceWire
}): LongitudinalInterval[] {
  const limitMm = geometry.referenceEdgeLimitMm
  if (limitMm === undefined) return []
  const { surfaces } = getWireReferenceSurfaces({ geometry, wire })
  return surfaces.flatMap(({ pour, verticalGapMm }) =>
    getEdgeCoverage({ limitMm, wire, pour, verticalGapMm }),
  )
}
