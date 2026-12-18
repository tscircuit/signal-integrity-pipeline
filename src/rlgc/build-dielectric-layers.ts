import type { Dielectric, Stackup } from "../model"
import { buildLaminateLayer } from "./build-laminate-layer"
import type { CrossSectionDielectricLayer } from "./cross-section"
import { findNearestLaminate } from "./find-nearest-laminate"
import { laminateLayers } from "./laminate-layers"

/** Fill interior copper slots with adjacent laminate and model both outer faces with soldermask. */
export function buildDielectricLayers({
  stackup,
  materials,
}: {
  stackup: Stackup
  materials: Dielectric
}): CrossSectionDielectricLayer[] {
  const { copperLayers } = stackup
  const dielectrics = laminateLayers({ stackup, materials })
  const dielectricLayers: CrossSectionDielectricLayer[] = []
  for (const [layerIndex, laminate] of dielectrics.entries()) {
    const lowerLaminate = dielectrics[layerIndex - 1]
    if (lowerLaminate && lowerLaminate.zMaxMm < laminate.zMinMm) {
      const zMinMm = lowerLaminate.zMaxMm
      const zMaxMm = laminate.zMinMm
      dielectricLayers.push(
        buildLaminateLayer({
          laminate: findNearestLaminate({
            lowerLaminate,
            upperLaminate: laminate,
            centerMm: (zMinMm + zMaxMm) / 2,
          }),
          zMinMm,
          zMaxMm,
        }),
      )
    }
    dielectricLayers.push(
      buildLaminateLayer({
        laminate,
        zMinMm: laminate.zMinMm,
        zMaxMm: laminate.zMaxMm,
      }),
    )
  }

  const { maskThicknessMm, maskRelativePermittivity, maskLossTangent } =
    materials
  if (maskThicknessMm === 0) return dielectricLayers
  for (const copperLayer of copperLayers) {
    if (copperLayer.name !== "top" && copperLayer.name !== "bottom") continue
    let zMm = copperLayer.zMinMm
    if (copperLayer.name === "bottom") zMm -= maskThicknessMm
    dielectricLayers.push({
      zMm,
      thicknessMm: copperLayer.zMaxMm - copperLayer.zMinMm + maskThicknessMm,
      relativePermittivity: maskRelativePermittivity,
      lossTangent: maskLossTangent,
    })
  }
  return dielectricLayers.sort(
    (firstLayer, secondLayer) => firstLayer.zMm - secondLayer.zMm,
  )
}
