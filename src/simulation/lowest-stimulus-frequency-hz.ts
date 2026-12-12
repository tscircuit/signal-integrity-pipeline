import type { Control } from "../model"

/** Milliseconds per second. */
const MILLISECONDS_PER_SECOND = 1000

/** Bound the fast fit by the shortest repeating period as well as long holds across its seam. */
export function lowestStimulusFrequencyHz(stimuli: Control["stimuli"]): number {
  let lowest = Infinity
  for (const stimulus of stimuli) {
    const { bits, repeat } = stimulus.transmission_pattern
    let longest = 0
    let first = 0
    let start = 0
    for (let i = 1; i < bits.length; i++) {
      if (bits[i] === bits[start]) continue
      const length = i - start
      if (start === 0) first = length
      longest = Math.max(longest, length)
      start = i
    }
    if (start === 0) {
      if (bits[0] !== String(stimulus.initial_state)) return 0
      continue
    }
    if (!repeat) return 0
    let last = bits.length - start
    if (bits[0] === bits[start]) last += first
    longest = Math.max(longest, last)
    // Only divisors can tile the word. Avoid duplicating large bit strings.
    let period = bits.length
    for (let size = 2; size <= bits.length / 2; size++) {
      if (bits.length % size !== 0) continue
      if (!bits.startsWith(bits.slice(size))) continue
      period = size
      break
    }
    const periodBits = Math.max(period, 2 * longest)
    lowest = Math.min(
      lowest,
      MILLISECONDS_PER_SECOND / (periodBits * stimulus.bit_duration_ms),
    )
  }
  return lowest
}
