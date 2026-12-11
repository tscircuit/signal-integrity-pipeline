import type { PanelPair } from "./cross-section-kernel-shared"
import { evaluateDirectKernel } from "./evaluate-direct-kernel"
import { evaluateFreeKernel } from "./evaluate-free-kernel"

/** Grounded half-space Green function with an analytic logarithmic singularity. */
export function evaluateHalfSpaceKernel({
  targetPanel,
  sourcePanel,
}: PanelPair): number {
  const isNormalField = targetPanel.conductorIndex < 0
  return (
    evaluateDirectKernel({ targetPanel, sourcePanel, isNormalField }) -
    evaluateFreeKernel({
      targetPanel,
      sourcePanel,
      isMirrored: true,
      isNormalField,
    })
  )
}
