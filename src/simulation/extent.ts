import type { SampleExtent } from "./waveform-visual-shared"

/** Lowest and highest of many samples, without spreading them onto the call stack. */
export function extent(levels: readonly number[]): SampleExtent {
  let low = Infinity
  let high = -Infinity
  for (const level of levels) {
    low = Math.min(low, level)
    high = Math.max(high, level)
  }
  return [low, high]
}
