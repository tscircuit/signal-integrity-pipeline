/// <reference path="./stdlib-math.d.ts" />
import atan from "@stdlib/math/base/special/atan/lib/index.js"
import log from "@stdlib/math/base/special/ln/lib/index.js"
import { hypotenuse } from "../kernel"
import { evaluateLogDistanceIntegral } from "./cross-section-integrals"
import {
  COPLANAR_TOLERANCE,
  MAX_PARALLEL_LENGTH_RATIO,
  MAX_PARALLEL_SEPARATION,
  PARALLEL_TOLERANCE,
  type PanelPair,
  quadrature,
} from "./cross-section-kernel-shared"
import { evaluateParallelPanelIntegral } from "./evaluate-parallel-panel-integral"

/** Analytic source integral, with four-point target averaging, for the free-space logarithmic kernel. */
export function evaluateFreeKernel({
  targetPanel,
  sourcePanel,
  isMirrored,
  isNormalField,
}: PanelPair & {
  isMirrored?: boolean
  isNormalField: boolean
}): number {
  let tangentZ = sourcePanel.tangentZ
  let sourceZMm = sourcePanel.centerZMm
  if (isMirrored) {
    tangentZ = -tangentZ
    sourceZMm = -sourceZMm
  }
  const dx = targetPanel.centerXMm - sourcePanel.centerXMm
  const dz = targetPanel.centerZMm - sourceZMm
  const isParallel =
    Math.abs(
      targetPanel.tangentX * tangentZ -
        targetPanel.tangentZ * sourcePanel.tangentX,
    ) < PARALLEL_TOLERANCE
  const longerPanelMm = Math.max(targetPanel.lengthMm, sourcePanel.lengthMm)
  const hasComparableLength =
    longerPanelMm <
    MAX_PARALLEL_LENGTH_RATIO *
      Math.min(targetPanel.lengthMm, sourcePanel.lengthMm)
  if (
    isParallel &&
    hasComparableLength &&
    hypotenuse(dx, dz) < MAX_PARALLEL_SEPARATION * longerPanelMm
  ) {
    // Project the center separation onto the source panel tangent and normal.
    const u = dx * sourcePanel.tangentX + dz * tangentZ
    const v = -dx * tangentZ + dz * sourcePanel.tangentX
    // The half-sum and half-difference of panel lengths locate the four endpoint pairs.
    const h = (targetPanel.lengthMm + sourcePanel.lengthMm) / 2
    const d = (targetPanel.lengthMm - sourcePanel.lengthMm) / 2
    const projection = {
      v,
      tangentX: sourcePanel.tangentX,
      tangentZ,
      isNormalField,
    }
    const high =
      evaluateParallelPanelIntegral({ x: u + h, ...projection }) -
      evaluateParallelPanelIntegral({ x: u + d, ...projection })
    const low = evaluateParallelPanelIntegral({ x: u - d, ...projection })
    const end = evaluateParallelPanelIntegral({ x: u - h, ...projection })
    return (
      (high - low + end) /
      (2 * Math.PI * targetPanel.lengthMm * sourcePanel.lengthMm)
    )
  }
  // For unequal potential panels, average over the shorter panel and integrate the longer panel.
  if (
    !isNormalField &&
    !isMirrored &&
    targetPanel.lengthMm > sourcePanel.lengthMm
  )
    return evaluateFreeKernel({
      targetPanel: sourcePanel,
      sourcePanel: targetPanel,
      isNormalField: false,
    })
  let result = 0
  const halfSourceLengthMm = sourcePanel.lengthMm / 2
  for (let i = 0; i < quadrature.length; i++) {
    const t = quadrature[i][0]
    const weight = quadrature[i][1]
    const quadratureDxMm =
      targetPanel.centerXMm +
      (t * targetPanel.tangentX * targetPanel.lengthMm) / 2 -
      sourcePanel.centerXMm
    const quadratureDzMm =
      targetPanel.centerZMm +
      (t * targetPanel.tangentZ * targetPanel.lengthMm) / 2 -
      sourceZMm
    const u = quadratureDxMm * sourcePanel.tangentX + quadratureDzMm * tangentZ
    const v = -quadratureDxMm * tangentZ + quadratureDzMm * sourcePanel.tangentX
    if (!isNormalField) {
      const potential =
        -(
          evaluateLogDistanceIntegral({ x: u + halfSourceLengthMm, y: v }) -
          evaluateLogDistanceIntegral({ x: u - halfSourceLengthMm, y: v })
        ) /
        (2 * Math.PI * sourcePanel.lengthMm)
      result += (potential * weight) / 2
      continue
    }
    // A horizontal source has no tangential contribution to the vertical field.
    let along = 0
    if (tangentZ !== 0)
      along =
        log(
          hypotenuse(u + halfSourceLengthMm, v) /
            hypotenuse(u - halfSourceLengthMm, v),
        ) / sourcePanel.lengthMm
    let across = 0
    const separation = Math.abs(v)
    if (!(separation < COPLANAR_TOLERANCE)) {
      const angle =
        atan((u + halfSourceLengthMm) / separation) -
        atan((u - halfSourceLengthMm) / separation)
      across = (Math.sign(v) * angle) / sourcePanel.lengthMm
    }
    const field =
      (tangentZ * along + sourcePanel.tangentX * across) / (2 * Math.PI)
    result += (field * weight) / 2
  }
  return result
}
