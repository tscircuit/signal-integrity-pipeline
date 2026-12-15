import { type DriverPattern, isQuiet } from "../board"
import { fail } from "./diagnostics"
import {
  CLOCK_PERIOD_BITS,
  MILLISECONDS_PER_SECOND,
  prbsPatterns,
  QUIET_PERIOD_BITS,
} from "./timing-shared"

/** End time in seconds after one pattern period, or one unit interval for a quiet driver. */
export function channelEndSeconds(channel: DriverPattern): number {
  const { bit_rate_bps: rate, offset_ms, pattern } = channel
  if (isQuiet(channel)) return QUIET_PERIOD_BITS / rate

  const startSeconds = offset_ms / MILLISECONDS_PER_SECOND
  if (pattern === "clock") return startSeconds + CLOCK_PERIOD_BITS / rate

  const prbs = prbsPatterns.get(pattern)
  if (!prbs) return startSeconds + pattern.length / rate
  if (pattern !== "prbs7") {
    fail(
      "simulation_duration",
      `${channel.name}: PRBS15 and PRBS31 need an explicit duration`,
    )
  }
  const periodBits = 2 ** prbs.width - 1
  return startSeconds + periodBits / rate
}
