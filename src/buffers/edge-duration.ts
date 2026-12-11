import { fail } from "./diagnostics"
import type { InspectedPin } from "./inspected-pin"
import { pinCapabilities } from "./pin-capabilities"
import { waveformEdgeDurationSeconds } from "./waveform-edge-duration-seconds"

/** Scale the loaded [Ramp] time by the linear 10–90% to 20–80% span ratio (80% / 60%). */
const RAMP_TO_EDGE_DURATION = 4 / 3

/**
 * Use the fastest 10–90% edge across all usable typical waveform tables to
 * bound the transient timestep, regardless of fixture load or edge direction.
 * Without a usable table, use the fastest typical [Ramp] estimate at R_load.
 */
export function edgeDurationSeconds(pin: InspectedPin): number {
  if (!pinCapabilities(pin).drive)
    fail(
      "ibis_edge_not_driving",
      `${pin.port}: input-only pin has no IBIS output edge duration`,
    )

  const durationsSeconds: number[] = []
  for (const waveform of pin.buffer.waveforms) {
    const durationSeconds = waveformEdgeDurationSeconds({
      samples: waveform.data,
    })
    if (durationSeconds !== undefined && durationSeconds > 0)
      durationsSeconds.push(durationSeconds)
  }
  if (durationsSeconds.length) return Math.min(...durationsSeconds)

  const ramp = pin.buffer.ramp
  const ratios = [ramp?.rising[0], ramp?.falling[0]]
  for (const ratio of ratios) {
    if (!ratio || ratio.voltage <= 0 || ratio.timeSeconds <= 0) continue
    const durationSeconds = ratio.timeSeconds * RAMP_TO_EDGE_DURATION
    durationsSeconds.push(durationSeconds)
  }
  if (!durationsSeconds.length)
    fail(
      "ibis_edge_duration_missing",
      `${pin.port}: IBIS edge duration missing at the typical corner`,
    )
  return Math.min(...durationsSeconds)
}
