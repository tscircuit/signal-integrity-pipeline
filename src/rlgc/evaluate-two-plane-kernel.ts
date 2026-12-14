/// <reference path="./stdlib-math.d.ts" />
import log from "@stdlib/math/base/special/ln/lib/index.js"
import log1p from "@stdlib/math/base/special/log1p/lib/index.js"
import sin from "@stdlib/math/base/special/sin/lib/index.js"
import sinh from "@stdlib/math/base/special/sinh/lib/index.js"
import { hypotenuse } from "../kernel"
import {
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
      // cosh(u) grows like exp(|u|)/2. Before overflow multiply both
      // denominators and their dividends by exp(-|u|).
      let scale = 1
      let denominator: number
      if (Math.abs(u) > Math.log(Number.MAX_VALUE)) {
        scale = Math.exp(-Math.abs(u))
        denominator = (1 - scale) ** 2 / 2 + 2 * scale * sin(v / 2) ** 2
      } else denominator = 2 * (sinh(u / 2) ** 2 + sin(v / 2) ** 2)
      const difference = 2 * targetPoint.sine * sourcePoint.sine * scale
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
          ((scale * sin(v)) / denominator - (scale * sin(s)) / numerator) /
          (4 * planeSpacingMm)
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
