import { DIELECTRIC_BOUNDARY_TOLERANCE_MM } from "./cross-section-regions"
import type { CrossSectionDielectricLayer } from "./cross-section-types"

/** Collapse interfaces that have no real permittivity contrast for capacitance-only calculations. */
export function mergeRealDielectricLayers(
  dielectricLayers: CrossSectionDielectricLayer[],
): CrossSectionDielectricLayer[] {
  const mergedLayers: CrossSectionDielectricLayer[] = []
  for (const layer of [...dielectricLayers].sort((a, b) => a.zMm - b.zMm)) {
    if (layer.relativePermittivity === 1) continue
    const previous = mergedLayers.at(-1)
    if (
      previous &&
      previous.relativePermittivity === layer.relativePermittivity &&
      Math.abs(layer.zMm - (previous.zMm + previous.thicknessMm)) <=
        DIELECTRIC_BOUNDARY_TOLERANCE_MM
    ) {
      mergedLayers[mergedLayers.length - 1] = {
        ...previous,
        thicknessMm: layer.zMm + layer.thicknessMm - previous.zMm,
      }
      continue
    }
    mergedLayers.push(layer)
  }
  return mergedLayers
}
