/// <reference path="./stdlib-math.d.ts" />
import atan from "@stdlib/math/base/special/atan/lib/index.js"
import log from "@stdlib/math/base/special/ln/lib/index.js"
import { hypotenuse } from "../kernel"

/** Antiderivative of log distance, including points on a source panel. */
export function evaluateLogDistanceIntegral({
  x,
  y,
}: {
  x: number
  y: number
}): number {
  let correction = 0
  if (y) correction = Math.abs(y) * atan(x / Math.abs(y))
  return x * log(hypotenuse(x, y) || 1) - x + correction
}
