import { inRing } from "../geometry/in-ring"
import { polygonContains } from "../geometry/polygon"
import { polygonCutoutContains } from "../geometry/polygon-cutout-contains"
import type { CopperPoint } from "../geometry/types"
import type { LayerRef } from "../schema"
import { measurePourBoundsGapMm } from "./measure-pour-bounds-gap-mm"
import { measurePourGapMm } from "./measure-pour-gap-mm"
import type { ReferenceGeometry } from "./reference-geometry"

/** Clearance circle and departures from concentricity beyond polygon chord error. */
interface Aperture {
  diameterMm: number
  irregular: boolean
}

// Allow chord error of the rendered circular pours.
const RADIAL_TOLERANCE_MM = 0.002

/** Twice the distance to copper on each layer with an enclosed opening at the via. */
export function findViaAntipads({
  point,
  pours,
}: {
  point: CopperPoint
  pours: ReferenceGeometry["pours"]
}): ReadonlyMap<LayerRef, Aperture> {
  const aperturedLayers = new Set(
    pours
      .filter(({ polygon }) => polygonCutoutContains({ point, polygon }))
      .map(({ layer }) => layer),
  )
  const diameters = new Map<LayerRef, Aperture>()
  for (const layer of aperturedLayers) {
    const layerPours = pours.filter((pour) => pour.layer === layer)
    if (layerPours.some(({ polygon }) => polygonContains({ point, polygon })))
      continue
    let radiusMm = Infinity
    for (const pour of layerPours) {
      if (measurePourBoundsGapMm({ point, pour }) >= radiusMm) continue
      radiusMm = Math.min(radiusMm, measurePourGapMm({ point, pour }))
    }
    const irregular = layerPours.some(({ polygon }) =>
      polygon
        .slice(1)
        .some(
          (ring) =>
            inRing({ ring, point }) &&
            ring.some(
              ([x, y]) =>
                Math.hypot(x - point[0], y - point[1]) >
                radiusMm + RADIAL_TOLERANCE_MM,
            ),
        ),
    )
    diameters.set(layer, { diameterMm: 2 * radiusMm, irregular })
  }
  return diameters
}
