import type { CrossSection } from "../model"
import { DIELECTRIC_BOUNDARY_TOLERANCE_MM } from "./cross-section-regions"

/** Clip dielectric beyond the outer references, letting the field solver partition interior planes. */
export function clipDielectricLayers(crossSection: CrossSection): CrossSection {
  const { conductors, planes } = crossSection
  let lowestConductorZMm = Infinity
  let highestConductorZMm = -Infinity
  for (const conductor of conductors) {
    lowestConductorZMm = Math.min(lowestConductorZMm, conductor.zMm)
    highestConductorZMm = Math.max(
      highestConductorZMm,
      conductor.zMm + conductor.thicknessMm,
    )
  }
  let lowerBoundMm = -Infinity
  let upperBoundMm = Infinity
  for (const plane of planes) {
    if (plane.zMm <= lowestConductorZMm)
      lowerBoundMm = Math.max(lowerBoundMm, plane.zMm)
    if (plane.zMm >= highestConductorZMm)
      upperBoundMm = Math.min(upperBoundMm, plane.zMm)
  }
  const dielectricLayers = crossSection.dielectricLayers.flatMap((layer) => {
    const zMm = Math.max(lowerBoundMm, layer.zMm)
    const thicknessMm =
      Math.min(upperBoundMm, layer.zMm + layer.thicknessMm) - zMm
    if (thicknessMm <= DIELECTRIC_BOUNDARY_TOLERANCE_MM) return []
    if (zMm === layer.zMm && layer.zMm + layer.thicknessMm <= upperBoundMm)
      return [layer]
    return [{ ...layer, zMm, thicknessMm }]
  })
  return { ...crossSection, dielectricLayers }
}
