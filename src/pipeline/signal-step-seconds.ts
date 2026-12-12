import type { DriverPattern } from "../board"
import { Diagnostic } from "../kernel"

/** Set the maximum transient step relative to the shortest bit. */
const STEPS_PER_BIT = 100

/** Set the maximum transient step relative to the fastest edge. */
const STEPS_PER_EDGE = 20

/** Ensure the maximum step is strictly shorter than the recording. */
const MIN_STEPS_PER_RECORDING = 2

/** Limit the step by the shortest bit, fastest edge and recording duration. */
export function signalStepSeconds({
  refinement = 1,
  patterns,
  durationSeconds,
  fastestEdgeSeconds,
}: {
  refinement?: number
  patterns: readonly DriverPattern[]
  durationSeconds: number
  fastestEdgeSeconds: number
}): number {
  const rate = Math.max(...patterns.map((signal) => signal.bit_rate_bps))
  const stepSeconds =
    Math.min(
      1 / rate / STEPS_PER_BIT,
      fastestEdgeSeconds / STEPS_PER_EDGE,
      durationSeconds / MIN_STEPS_PER_RECORDING,
    ) / refinement
  if (!Number.isFinite(stepSeconds) || stepSeconds <= 0)
    throw new Diagnostic(
      "pipeline",
      "simulation_timing",
      "Transient timestep must be finite and positive (time_per_step)",
    )
  return stepSeconds
}
