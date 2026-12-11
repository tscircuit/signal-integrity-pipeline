/** Clamp an interpolation fraction to the original wire. */
export function clampFraction(fraction: number): number {
  return Math.max(0, Math.min(1, fraction))
}
