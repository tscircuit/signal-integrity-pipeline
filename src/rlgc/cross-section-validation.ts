import { defaultCopperConductivitySm } from "../board"
import type { CrossSection } from "../model"
import { fail } from "./diagnostics"
import { validateConductors } from "./validate-conductors"
import { validateDielectrics } from "./validate-dielectrics"

/** Bound the dense conductor matrices assembled across all shielded regions. */
const MAX_CONDUCTORS = 512

/** Reject unsupported/degenerate geometry rather than changing copper or material boundaries. */
export function validateCrossSection(crossSection: CrossSection): void {
  if (!crossSection.conductors.length || !crossSection.planes.length) {
    fail({
      code: "cross_section_geometry",
      text: "A cross-section needs conductors and at least one solid reference plane",
    })
  }
  if (crossSection.conductors.length > MAX_CONDUCTORS) {
    fail({
      code: "mesh_panel_limit",
      text: `Cross-section exceeds the conductor limit of ${MAX_CONDUCTORS}`,
    })
  }
  validateConductors(crossSection)
  for (const [i, plane] of crossSection.planes.entries()) {
    const conductivity = plane.conductivitySm ?? defaultCopperConductivitySm
    const hasFiniteInputs = [plane.zMm, conductivity].every(Number.isFinite)
    if (
      !hasFiniteInputs ||
      conductivity <= 0 ||
      crossSection.planes.slice(i + 1).some((p) => p.zMm === plane.zMm)
    ) {
      fail({
        code: "cross_section_geometry",
        text: "Reference planes need unique finite heights and positive conductivity",
      })
    }
  }
  validateDielectrics(crossSection.dielectricLayers)
}
