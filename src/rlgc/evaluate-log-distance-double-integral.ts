/// <reference path="./stdlib-math.d.ts" />
import atan from "@stdlib/math/base/special/atan/lib/index.js"
import log from "@stdlib/math/base/special/ln/lib/index.js"
import { hypotenuse } from "../kernel"

/** Second antiderivative of log distance, for exact Galerkin integration of parallel panels. */
export function evaluateLogDistanceDoubleIntegral({
  x,
  y,
}: {
  x: number
  y: number
}): number {
  const r = hypotenuse(x, y)
  let logarithm = 0
  let correction = 0
  if (r) logarithm = 0.5 * (x * x - y * y) * log(r)
  if (y) correction = Math.abs(y) * x * atan(x / Math.abs(y))
  return logarithm - 0.75 * x * x + correction
}
