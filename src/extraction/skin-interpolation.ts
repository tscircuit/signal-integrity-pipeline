import type { LossPole } from "./loss-pole"

/** Interpolate sqrt((s + shift) / pi) at DC and conjugate frequency pairs. See docs/loss-fit.md. */
export function skinInterpolation({
  band,
  count,
  shift,
}: {
  band: LossPole["band"]
  count: number
  shift: number
}): LossPole[] {
  const { lowHz: low, highHz: high } = band
  const dc = Math.sqrt(shift)
  // Chebyshev nodes in log frequency. Store Re(a) and |a|² for a = sqrt(shift + j omega).
  const pairs = Array.from({ length: count }, (_, i) => {
    const angle = (Math.PI * (i + 0.5)) / count
    const omega =
      2 * Math.PI * low * (high / low) ** ((1 - Math.cos(angle)) / 2)
    const square = Math.hypot(shift, omega)
    return { square, real: Math.sqrt((square + shift) / 2) }
  })
  // Above this sum of root magnitudes, the complementary phase is below pi/2.
  const limit =
    dc + pairs.reduce((sum, pair) => sum + 2 * Math.sqrt(pair.square), 0)
  return Array.from({ length: count }, (_, i) => {
    const target = (i + 0.5) * Math.PI
    let lo = 0
    let hi = limit
    for (;;) {
      const y = (lo + hi) / 2
      if (y === lo || y === hi) break
      let phase = Math.atan2(dc, y)
      for (const { square, real } of pairs)
        phase += Math.atan2(2 * real * y, y * y - square)
      if (phase > target) lo = y
      else hi = y
    }
    const y = hi
    const rate = shift + y * y
    let slope = dc / rate
    for (const { square, real } of pairs)
      slope +=
        (2 * real * (y * y + square)) /
        ((y * y - square) ** 2 + (2 * real * y) ** 2)
    return {
      band,
      rate,
      skin: (2 * y * y) / (Math.sqrt(Math.PI) * rate * slope),
      dielectric: 0,
    }
  })
}
