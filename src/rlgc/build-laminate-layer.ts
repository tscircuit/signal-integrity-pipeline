import type { LaminateLayer } from "./build-dielectric-layers-shared"
import type { CrossSectionDielectricLayer } from "./cross-section"
import { fail } from "./diagnostics"

/** Convert one stackup interval to the planar laminate model. */
export function buildLaminateLayer({
  laminate,
  zMinMm,
  zMaxMm,
  lossTangent,
}: {
  laminate: LaminateLayer
  zMinMm: number
  zMaxMm: number
  lossTangent: number
}): CrossSectionDielectricLayer {
  const { relativePermittivity } = laminate
  if (relativePermittivity === undefined)
    fail({
      code: "cross_section_geometry",
      text: `Laminate at z=${laminate.zMinMm} mm needs declared relative permittivity`,
    })
  return {
    zMm: zMinMm,
    thicknessMm: zMaxMm - zMinMm,
    relativePermittivity,
    lossTangent,
  }
}
