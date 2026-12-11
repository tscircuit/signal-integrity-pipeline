/// <reference path="./stdlib-math.d.ts" />
import log from "@stdlib/math/base/special/ln/lib/index.js"
import {
  type PanelPair,
  SELF_LOG_INTEGRAL,
} from "./cross-section-kernel-shared"
import { evaluateFreeKernel } from "./evaluate-free-kernel"

/** Integrated free-space interaction before applying grounded-plane images. */
export function evaluateDirectKernel({
  targetPanel,
  sourcePanel,
  isNormalField,
}: PanelPair & { isNormalField: boolean }): number {
  if (targetPanel !== sourcePanel)
    return evaluateFreeKernel({ targetPanel, sourcePanel, isNormalField })
  if (isNormalField) return 0
  return (-log(targetPanel.lengthMm) + SELF_LOG_INTEGRAL) / (2 * Math.PI)
}
