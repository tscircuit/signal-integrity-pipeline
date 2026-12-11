/** Milliseconds in one second. */
const MILLISECONDS_PER_SECOND = 1000

/** A quiet level needs one unit interval. */
const QUIET_PERIOD_BITS = 1

/** Clock alternates between one low bit and one high bit. */
const CLOCK_PERIOD_BITS = 2

export { QUIET_PERIOD_BITS, MILLISECONDS_PER_SECOND, CLOCK_PERIOD_BITS }

/** Shift-register widths and feedback taps for each pseudo-random binary sequence (PRBS). */
export const prbsPatterns = new Map([
  ["prbs7", { width: 7, tap: 6 }],
  ["prbs15", { width: 15, tap: 14 }],
  ["prbs31", { width: 31, tap: 28 }],
])
