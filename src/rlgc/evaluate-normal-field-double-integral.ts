/// <reference path="./stdlib-math.d.ts" />
import atan from "@stdlib/math/base/special/atan/lib/index.js"
import log from "@stdlib/math/base/special/ln/lib/index.js"
import { hypotenuse } from "../kernel"

/** Normal derivative of the second primitive; the coplanar principal value is zero. */
export function evaluateNormalFieldDoubleIntegral({
  x,
  y,
}: {
  x: number
  y: number
}): number {
  if (!y) return 0
  return (
    Math.sign(y) *
    (x * atan(x / Math.abs(y)) - Math.abs(y) * (log(hypotenuse(x, y)) + 0.5))
  )
}
