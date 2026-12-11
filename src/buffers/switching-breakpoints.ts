import { thinSwitchingLine } from "./thin-switching-line"
import { validateIbisSwitchingCoefficientTolerance } from "./validate-ibis-switching-coefficient-tolerance"

/** Allow 0.1% of a full-scale pullup or pulldown coefficient as interpolation error. */
const DEFAULT_SWITCHING_COEFFICIENT_TOLERANCE = 1e-3

/** Simplify the compiled IBIS sources before assembly creates ngspice breakpoints. */
export function thinIbisSwitchingBreakpoints({
  source,
  tolerance = DEFAULT_SWITCHING_COEFFICIENT_TOLERANCE,
}: {
  source: string
  tolerance?: number
}): string {
  validateIbisSwitchingCoefficientTolerance(tolerance)
  if (tolerance === 0) return source
  return source
    .split("\n")
    .map((line) => thinSwitchingLine({ line, tolerance }))
    .join("\n")
}
