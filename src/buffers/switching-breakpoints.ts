import { thinSwitchingLine } from "./thin-switching-line"
import { validateIbisSwitchingCoefficientTolerance } from "./validate-ibis-switching-coefficient-tolerance"

/** Simplify the compiled IBIS sources before assembly creates ngspice breakpoints. */
export function thinIbisSwitchingBreakpoints({
  source,
  tolerance = 0,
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
