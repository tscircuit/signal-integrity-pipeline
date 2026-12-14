import { hypotenuse } from "../../kernel"

/** Twice integrate 1/sqrt(d²+z²) in mm without cancellation for small offsets. */
export function filamentIntegral({ z, d }: { z: number; d: number }): number {
  return z * Math.asinh(z / d) - z ** 2 / (hypotenuse(z, d) + d)
}
