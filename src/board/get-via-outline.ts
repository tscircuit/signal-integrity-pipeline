import type { Polygon } from "@flatten-js/core"
import { getViaPolygon } from "@tscircuit/circuit-json-util"
import type { CopperVia } from "./copper-geometry-types"

/** Build the measured via copper, including the drill bore. */
export function getViaOutline(via: CopperVia): Polygon | undefined {
  const { outerDiameterMm, holeDiameterMm } = via
  if (
    !Number.isFinite(outerDiameterMm) ||
    holeDiameterMm === undefined ||
    !Number.isFinite(holeDiameterMm) ||
    holeDiameterMm <= 0 ||
    holeDiameterMm >= outerDiameterMm
  )
    return undefined
  const [x, y] = via.point
  return getViaPolygon({ x, y }, outerDiameterMm, holeDiameterMm)
}
