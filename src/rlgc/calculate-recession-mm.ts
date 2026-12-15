import { hypotenuse } from "../kernel"
import type { FieldRegion } from "./cross-section-types"
import { referenceConductivitySm } from "./cross-section-types"

/** Bound wall recession by conductor dimensions, conductor clearances and surface resistivity. */
export function calculateRecessionMm({
  region,
  recessionFraction,
}: {
  region: FieldRegion
  recessionFraction: number
}): number {
  const conductorGapsMm = region.conductors.flatMap((a, i) =>
    region.conductors.slice(i + 1).map((b) => {
      const horizontalGapMm = Math.max(
        0,
        Math.abs(a.xMm - b.xMm) - (a.widthMm + b.widthMm) / 2,
      )
      const verticalGapMm = Math.max(
        0,
        a.zMm - b.zMm - b.thicknessMm,
        b.zMm - a.zMm - a.thicknessMm,
      )
      return hypotenuse(horizontalGapMm, verticalGapMm)
    }),
  )
  const conductorSpansMm = region.conductors.flatMap((c) => {
    const spansMm = [c.widthMm, c.thicknessMm, c.zMm]
    if (region.planeSpacingMm)
      spansMm.push(region.planeSpacingMm - c.zMm - c.thicknessMm)
    return spansMm
  })
  const scaleMm = Math.min(
    ...conductorSpansMm.map((spanMm) => spanMm / 2),
    ...conductorGapsMm.map((gapMm) => gapMm / 4),
  )
  const lowerWeight = Math.sqrt(
    referenceConductivitySm / region.lowerPlaneConductivitySm,
  )
  const upperWeight = Math.sqrt(
    referenceConductivitySm / region.upperPlaneConductivitySm,
  )
  const conductorWeights = region.conductors.map((c) => {
    return Math.sqrt(referenceConductivitySm / c.conductivitySm)
  })
  const weight = Math.max(1, lowerWeight, upperWeight, ...conductorWeights)
  return (recessionFraction * scaleMm) / weight
}
