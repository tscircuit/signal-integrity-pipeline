import type { Deck } from "../model"
import type { SpiceProbeRow } from "../observation"
import { TRANSIENT_TIME_TOLERANCE } from "./channel-transient-analysis-shared"
import { fail } from "./diagnostics"

/** Require samples covering the declared transient either side of timestamp rounding. */
export function validateCoverage({
  compiled,
  rows,
}: {
  compiled: Deck
  rows: SpiceProbeRow[]
}): void {
  const toleranceSeconds = compiled.durationSeconds * TRANSIENT_TIME_TOLERANCE
  const firstTimeSeconds = rows[0][0]
  if (
    firstTimeSeconds < 0 ||
    firstTimeSeconds > Math.max(compiled.stepSeconds, toleranceSeconds)
  ) {
    fail(
      "simulation_start",
      `${compiled.name}: solver output omits the beginning of the transient`,
    )
  }
  const lastTimeSeconds = rows[rows.length - 1][0]
  if (Math.abs(lastTimeSeconds - compiled.durationSeconds) > toleranceSeconds) {
    fail(
      "simulation_duration",
      `${compiled.name}: solver did not complete the declared duration`,
    )
  }
}
