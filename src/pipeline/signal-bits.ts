import type { DriverPattern } from "../board"
import { Diagnostic } from "../kernel"
import { fail } from "./diagnostics"
import { isBitPattern } from "./is-bit-pattern"
import { MILLISECONDS_PER_SECOND } from "./milliseconds-per-second"
import { prbsPatterns } from "./timing"

/** Round bit intervals with the same floating-point tolerance as the IBIS converter. */
const INTERVAL_ROUNDING_ULPS = 8

/** The bit-string boundary must fit in one string in the supported Node runtime. */
const MAX_PATTERN_BITS = 2 ** 29 - 24

/** Generate only the part of the seeded PRBS needed for the requested recording. */
export function signalBits({
  signal,
  durationSeconds,
}: {
  signal: DriverPattern
  durationSeconds: number
}): string {
  const prbs = prbsPatterns.get(signal.pattern)
  const { seed, pattern } = signal
  let mask = 0
  if (prbs) {
    mask = 2 ** prbs.width - 1
    if (
      seed === undefined ||
      !Number.isInteger(seed) ||
      seed < 1 ||
      seed > mask
    ) {
      fail(
        "stimulus_pattern",
        `Signal "${signal.name}": ${pattern} seed must be an integer in 1..${mask}.`,
      )
    }
  }

  if (!prbs && pattern !== "clock" && !isBitPattern(pattern)) {
    const validPatterns =
      "a pseudo-random binary sequence (PRBS), clock, or a literal bit string"
    fail("stimulus_pattern", `${signal.name}: pattern must be ${validPatterns}`)
  }
  if (signal.driver_disabled) return "0"
  if (pattern === "clock") return "01"
  if (!prbs || seed === undefined) return pattern

  let state = seed
  const captureSeconds =
    durationSeconds - signal.offset_ms / MILLISECONDS_PER_SECOND
  const bitSeconds =
    MILLISECONDS_PER_SECOND / signal.bit_rate_bps / MILLISECONDS_PER_SECOND
  const intervals = captureSeconds / bitSeconds
  const roundingTolerance =
    Math.max(1, intervals) * Number.EPSILON * INTERVAL_ROUNDING_ULPS
  const count = Math.min(
    mask,
    Math.max(1, Math.ceil(intervals - roundingTolerance)),
  )
  if (!Number.isFinite(count)) {
    fail(
      "simulation_timing",
      `Signal "${signal.name}": ${pattern} pattern length must be finite`,
    )
  }
  if (count > MAX_PATTERN_BITS) {
    throw new Diagnostic(
      "pipeline",
      "simulation_timing",
      `Signal "${signal.name}": ${pattern} pattern exceeds ${MAX_PATTERN_BITS} bits`,
    )
  }
  const { width, tap } = prbs
  let bits = ""
  for (let i = 0; i < count; i++) {
    const highBit = state >>> (width - 1)
    const feedback = (highBit ^ (state >>> (tap - 1))) & 1
    bits = `${bits}${highBit & 1}`
    state = ((state << 1) | feedback) & mask
  }
  return bits
}
