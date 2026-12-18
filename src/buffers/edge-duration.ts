import { ibisCornerValue } from "@tscircuit/ibis-to-spice"
import { fail } from "./diagnostics"
import type { InspectedPin } from "./inspected-pin"
import { pinCapabilities } from "./pin-capabilities"
import { waveformEdgeDurationSeconds } from "./waveform-edge-duration-seconds"

/** Scale the loaded [Ramp] time by the linear 10–90% to 20–80% span ratio (80% / 60%). */
const RAMP_TO_EDGE_DURATION = 4 / 3

/**
 * Use the fastest 10–90% edge across all usable selected waveform tables to
 * bound the transient timestep, regardless of fixture load or edge direction.
 * Without a usable table, use the fastest selected [Ramp] estimate at R_load.
 */
export function edgeDurationSeconds(pin: InspectedPin): number {
  if (!pinCapabilities(pin).drive)
    fail(
      "ibis_edge_not_driving",
      `${pin.port}: input-only pin has no IBIS output edge duration`,
    )

  const corner = pin.corner
  const durationsSeconds: number[] = []
  for (const waveform of pin.buffer.waveforms) {
    const samples: typeof waveform.data = []
    for (const row of waveform.data) {
      const [timeSeconds, typical, minimum, maximum] = row
      const voltage = ibisCornerValue({
        values: [typical, minimum, maximum],
        corner,
      })
      if (voltage === null) break
      samples.push([timeSeconds, voltage, null, null])
    }
    if (samples.length !== waveform.data.length) continue
    const durationSeconds = waveformEdgeDurationSeconds({
      samples,
    })
    if (durationSeconds !== undefined && durationSeconds > 0)
      durationsSeconds.push(durationSeconds)
  }
  if (durationsSeconds.length) return Math.min(...durationsSeconds)

  const ramp = pin.buffer.ramp
  const ratios = [
    ibisCornerValue({ values: ramp?.rising, corner }),
    ibisCornerValue({ values: ramp?.falling, corner }),
  ]
  for (const ratio of ratios) {
    if (!ratio || ratio.voltage <= 0 || ratio.timeSeconds <= 0) continue
    const durationSeconds = ratio.timeSeconds * RAMP_TO_EDGE_DURATION
    durationsSeconds.push(durationSeconds)
  }
  if (!durationsSeconds.length)
    fail(
      "ibis_edge_duration_missing",
      `${pin.port}: IBIS edge duration missing at the ${corner} corner`,
    )
  return Math.min(...durationsSeconds)
}
