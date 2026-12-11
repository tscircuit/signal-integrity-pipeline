/// <reference path="./stdlib-math.d.ts" />
import log from "@stdlib/math/base/special/ln/lib/index.js"
import log1p from "@stdlib/math/base/special/log1p/lib/index.js"
import sin from "@stdlib/math/base/special/sin/lib/index.js"
import sinh from "@stdlib/math/base/special/sinh/lib/index.js"
import { hypotenuse } from "../kernel"
import {
  MAX_SEPARATION_IN_PLANE_HEIGHTS,
  NEAR_PANEL_LENGTHS,
  type SampledPanel,
} from "./cross-section-kernel-shared"
import { evaluateDirectKernel } from "./evaluate-direct-kernel"

/** Integrate the exact two-plane Green function, analytically near its singularity. */
export function evaluateTwoPlaneKernel({
  target,
  source,
  planeSpacingMm,
}: {
  target: SampledPanel
  source: SampledPanel
  planeSpacingMm: number
}): number {
  const targetPanel = target.panel
  const sourcePanel = source.panel
  const isNormalField = targetPanel.conductorIndex < 0
  const centerDx = targetPanel.centerXMm - sourcePanel.centerXMm
  const horizontalGap =
    Math.abs(centerDx) - (targetPanel.lengthMm + sourcePanel.lengthMm) / 2
  if (horizontalGap > MAX_SEPARATION_IN_PLANE_HEIGHTS * planeSpacingMm) return 0
  const isNear =
    hypotenuse(centerDx, targetPanel.centerZMm - sourcePanel.centerZMm) <
    NEAR_PANEL_LENGTHS * (targetPanel.lengthMm + sourcePanel.lengthMm)
  let result = 0
  if (isNear)
    result = evaluateDirectKernel({ targetPanel, sourcePanel, isNormalField })
  for (const targetPoint of target.points) {
    const { zMm: za, weight: wa } = targetPoint
    for (const sourcePoint of source.points) {
      const { zMm: zb, weight: wb } = sourcePoint
      const dx =
        centerDx +
        (targetPoint.doubleOffsetXMm - sourcePoint.doubleOffsetXMm) / 2
      const dz = za - zb
      // Scale the horizontal separation and direct and reflected vertical separations by pi / plane spacing.
      const u = (Math.PI * dx) / planeSpacingMm
      const v = (Math.PI * dz) / planeSpacingMm
      const s = (Math.PI * (za + zb)) / planeSpacingMm
      // Double quadrature points can be much farther apart than the nearest panel edges.
      const horizontalSeparation = Math.abs(dx) / planeSpacingMm
      if (horizontalSeparation > MAX_SEPARATION_IN_PLANE_HEIGHTS) {
        if (isNear && isNormalField)
          result -= (wa * wb * dz) / (8 * Math.PI * (dx * dx + dz * dz))
        if (isNear && !isNormalField)
          result += (wa * wb * log(hypotenuse(dx, dz))) / (8 * Math.PI)
        continue
      }
      const denominator = 2 * (sinh(u / 2) ** 2 + sin(v / 2) ** 2)
      const difference = 2 * targetPoint.sine * sourcePoint.sine
      const numerator = denominator + difference
      const isCoincident = dx === 0 && dz === 0
      if (isCoincident) {
        if (isNormalField)
          result -= (wa * wb * sin(s)) / (16 * planeSpacingMm * numerator)
        if (!isNormalField)
          result +=
            (wa * wb * log(numerator * 2 * (planeSpacingMm / Math.PI) ** 2)) /
            (16 * Math.PI)
        continue
      }
      if (isNormalField) {
        let field =
          (sin(v) / denominator - sin(s) / numerator) / (4 * planeSpacingMm)
        if (isNear) field -= dz / (2 * Math.PI * (dx * dx + dz * dz))
        result += (wa * wb * field) / 4
        continue
      }
      let potential = log1p(difference / denominator) / (4 * Math.PI)
      if (isNear) potential += log(hypotenuse(dx, dz)) / (2 * Math.PI)
      result += (wa * wb * potential) / 4
    }
  }
  return result
}
