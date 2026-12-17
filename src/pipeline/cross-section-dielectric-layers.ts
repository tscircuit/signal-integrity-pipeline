import type { SimulationPcbTraceCrossSectionDielectricLayer } from "circuit-json"
import type { CrossSection, Stackup } from "../model"
import { dielectricMaterialName } from "./dielectric-material-name"

/** The solved dielectric slabs, with z from the board bottom and the stackup material name when one laminate holds the slab. */
export function crossSectionDielectricLayers({
  crossSection,
  dielectrics,
  boardBottomZMm,
}: {
  crossSection: CrossSection
  dielectrics: Stackup["dielectrics"]
  boardBottomZMm: number
}): SimulationPcbTraceCrossSectionDielectricLayer[] {
  return crossSection.dielectricLayers.map((layer) => {
    const record: SimulationPcbTraceCrossSectionDielectricLayer = {
      z: layer.zMm - boardBottomZMm,
      thickness: layer.thicknessMm,
      relative_permittivity: layer.relativePermittivity,
    }
    const materialName = dielectricMaterialName({ layer, dielectrics })
    if (materialName !== undefined) record.material_name = materialName
    return record
  })
}
