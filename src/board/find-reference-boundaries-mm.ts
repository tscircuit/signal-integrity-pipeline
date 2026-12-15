import { findEdgeHandoffsMm } from "./copper/find-edge-handoffs-mm"
import { getReferenceCoverage } from "./copper/get-reference-coverage"
import { findWireReferences } from "./copper-geometry-references"
import type { SectionSweepGeometry } from "./copper-geometry-sweep-shared"
import type { TraceWire } from "./copper-geometry-types"
import { MIN_WIRE_LENGTH_MM } from "./copper-geometry-wire"
import { findSurfaceBoundariesMm } from "./find-surface-boundaries-mm"

/** Add edge handoffs only where no reference surface covers the existing interval. */
export function findReferenceBoundariesMm({
  wire,
  geometry,
}: {
  wire: TraceWire
  geometry: SectionSweepGeometry
}): number[] {
  const surfaceBoundariesMm = findSurfaceBoundariesMm({
    wire,
    pours: geometry.pours,
  }).sort((first, second) => first - second)
  if (geometry.referenceEdgeLimitMm === undefined) return surfaceBoundariesMm
  const positionsMm = [
    wire.longitudinalMinMm,
    ...surfaceBoundariesMm,
    wire.longitudinalMaxMm,
  ]
  const handoffsMm: number[] = []
  for (let index = 1; index < positionsMm.length; index++) {
    const startMm = positionsMm[index - 1]
    const endMm = positionsMm[index]
    if (endMm - startMm <= MIN_WIRE_LENGTH_MM) continue
    const interval = { startMm, endMm }
    if (
      findWireReferences({
        geometry,
        wire,
        positionMm: (startMm + endMm) / 2,
        interval,
      }).length
    )
      continue
    const coverage = getReferenceCoverage({ geometry, wire })
    handoffsMm.push(...findEdgeHandoffsMm({ coverage, interval }))
  }
  return [...surfaceBoundariesMm, ...handoffsMm]
}
