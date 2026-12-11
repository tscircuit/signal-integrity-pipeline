import { defaultCopperConductivitySm } from "../board"
import type { FieldRegion } from "./cross-section-types"
import { fail } from "./diagnostics"

/** Recede every conducting wall (or only the cross-section conductors' walls) away from the field, weighted by its surface
 * resistivity. Vacuum is essential: moving a wall must not change the electrical dielectric geometry.
 */
export function recedeWalls({
  region,
  displacementMm,
  keepPlanesFixed = false,
}: {
  region: FieldRegion
  displacementMm: number
  keepPlanesFixed?: boolean
}): FieldRegion {
  let lowerPlaneOffsetMm = 0
  let upperPlaneOffsetMm = 0
  if (!keepPlanesFixed) {
    lowerPlaneOffsetMm =
      displacementMm *
      Math.sqrt(defaultCopperConductivitySm / region.lowerPlaneConductivitySm)
    upperPlaneOffsetMm =
      displacementMm *
      Math.sqrt(defaultCopperConductivitySm / region.upperPlaneConductivitySm)
  }
  let planeSpacingMm = 0
  if (region.planeSpacingMm)
    planeSpacingMm =
      region.planeSpacingMm + lowerPlaneOffsetMm + upperPlaneOffsetMm
  if (
    !keepPlanesFixed &&
    (lowerPlaneOffsetMm === 0 ||
      (region.planeSpacingMm && planeSpacingMm === region.planeSpacingMm))
  ) {
    fail({
      code: "cross_section_options",
      text: "Recession displacement is too small to move the reference planes",
    })
  }
  const conductors = region.conductors.map((c) => {
    const wallOffsetMm =
      displacementMm *
      Math.sqrt(
        defaultCopperConductivitySm /
          (c.conductivitySm ?? defaultCopperConductivitySm),
      )
    const widthMm = c.widthMm - 2 * wallOffsetMm
    const thicknessMm = c.thicknessMm - 2 * wallOffsetMm
    const zMm = c.zMm + wallOffsetMm + lowerPlaneOffsetMm
    if (
      widthMm === c.widthMm ||
      thicknessMm === c.thicknessMm ||
      zMm === c.zMm
    ) {
      fail({
        code: "cross_section_options",
        text: "Recession displacement is too small to move the conductor walls",
      })
    }
    return { ...c, widthMm, thicknessMm, zMm }
  })
  return {
    ...region,
    dielectricLayers: [],
    planeSpacingMm,
    conductors,
  }
}
