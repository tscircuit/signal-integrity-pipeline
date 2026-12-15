import {
  type DriverPattern,
  isQuiet,
  type SimulationPcbTransientChannelSimulation,
} from "../board"
import { fail } from "./diagnostics"
import { MILLISECONDS_PER_SECOND } from "./milliseconds-per-second"
import { defaultDurationSeconds } from "./timing"

/** Choose the capture duration in seconds and check coverage of enabled stimuli. */
export function channelSimulationDurationSeconds({
  channelSimulation,
  patterns,
}: {
  channelSimulation: SimulationPcbTransientChannelSimulation
  patterns: readonly DriverPattern[]
}): number {
  let durationSeconds: number
  if (channelSimulation.duration_ms === undefined)
    durationSeconds = defaultDurationSeconds(patterns)
  else durationSeconds = channelSimulation.duration_ms / MILLISECONDS_PER_SECOND
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    fail(
      "simulation_duration",
      "Recording duration must be finite and positive.",
      {
        subjects: [
          {
            kind: "record",
            id: channelSimulation.simulation_pcb_transient_channel_simulation_id,
          },
        ],
      },
    )
  }
  for (const signal of patterns) {
    if (signal.driver_disabled) continue
    const startSeconds = signal.offset_ms / MILLISECONDS_PER_SECOND
    if (!Number.isFinite(startSeconds) || startSeconds < 0)
      fail("simulation_start", `${signal.name}: invalid stimulus offset.`)
    // A constant driver holds its level from t=0.
    if (isQuiet(signal)) continue
    if (startSeconds >= durationSeconds)
      fail(
        "stimulus_coverage",
        `${signal.name}: stimulus starts after the experiment ends.`,
      )
  }
  return durationSeconds
}
