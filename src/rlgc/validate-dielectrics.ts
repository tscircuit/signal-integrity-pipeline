import { DIELECTRIC_BOUNDARY_TOLERANCE_MM } from "./cross-section-regions"
import type { CrossSectionDielectricLayer } from "./cross-section-types"
import { fail } from "./diagnostics"

/** Check that dielectric layers have physical properties and occupy distinct height intervals. */
export function validateDielectrics(
  dielectricLayers: CrossSectionDielectricLayer[],
): void {
  for (const [i, a] of dielectricLayers.entries()) {
    const hasFiniteInputs = [
      a.zMm,
      a.thicknessMm,
      a.relativePermittivity,
      a.lossTangent,
    ].every(Number.isFinite)
    if (
      !hasFiniteInputs ||
      a.thicknessMm <= 0 ||
      a.relativePermittivity < 1 ||
      a.lossTangent < 0
    ) {
      fail({
        code: "cross_section_geometry",
        text: "Dielectric layers need positive thickness, relative permittivity >= 1 and nonnegative loss tangent",
      })
    }
    const hasOverlap = dielectricLayers.slice(i + 1).some((b) => {
      return (
        a.zMm < b.zMm + b.thicknessMm - DIELECTRIC_BOUNDARY_TOLERANCE_MM &&
        b.zMm < a.zMm + a.thicknessMm - DIELECTRIC_BOUNDARY_TOLERANCE_MM
      )
    })
    if (hasOverlap)
      fail({
        code: "cross_section_geometry",
        text: "Dielectric layers overlap",
      })
  }
}
