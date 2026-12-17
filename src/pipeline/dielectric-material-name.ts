import type { CrossSection, Stackup } from "../model"

/**
 * The stackup material of the laminate that contains the slab's center with the same permittivity.
 * Soldermask and the laminate filling a copper layer's gaps have no stackup entry there, so they have no name.
 */
export function dielectricMaterialName({
  layer,
  dielectrics,
}: {
  layer: CrossSection["dielectricLayers"][number]
  dielectrics: Stackup["dielectrics"]
}): string | undefined {
  const centerMm = layer.zMm + layer.thicknessMm / 2
  const laminate = dielectrics.find(
    (dielectric) =>
      dielectric.zMinMm <= centerMm &&
      centerMm <= dielectric.zMaxMm &&
      dielectric.relativePermittivity === layer.relativePermittivity,
  )
  return laminate?.material
}
