import { hypotenuse } from "../kernel"
import type { BoundaryEdge } from "./boundary-edge"
import { calculatePanelFraction } from "./calculate-panel-fraction"
import type { BoundaryPanel } from "./cross-section-types"

/** Build panels along a straight edge with its outward metal normal. */
export function buildEdgePanels({
  startXMm,
  startZMm,
  endXMm,
  endZMm,
  conductorIndex,
  relativePermittivity,
  lossTangent,
  permittivityContrast = 0,
  contrastLossDerivative = 0,
  steps,
}: BoundaryEdge): BoundaryPanel[] {
  const result: BoundaryPanel[] = []
  const dxMm = endXMm - startXMm
  const dzMm = endZMm - startZMm
  const lengthMm = hypotenuse(dxMm, dzMm)
  for (let i = 0; i < steps; i++) {
    const startFraction = calculatePanelFraction({ i, steps })
    const endFraction = calculatePanelFraction({ i: i + 1, steps })
    result.push({
      centerXMm: startXMm + (dxMm * (startFraction + endFraction)) / 2,
      centerZMm: startZMm + (dzMm * (startFraction + endFraction)) / 2,
      tangentX: dxMm / lengthMm,
      tangentZ: dzMm / lengthMm,
      lengthMm: lengthMm * (endFraction - startFraction),
      conductorIndex,
      relativePermittivity,
      lossTangent,
      permittivityContrast,
      contrastLossDerivative,
    })
  }
  return result
}
