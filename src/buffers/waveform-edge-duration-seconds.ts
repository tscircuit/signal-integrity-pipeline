import type { IbisWaveform } from "@tscircuit/ibis-to-spice"
import { EDGE_END_FRACTION, EDGE_START_FRACTION } from "./edge-duration-shared"

/** Measure the first directed 10–90% excursion that stays at or beyond 10%. */
export function waveformEdgeDurationSeconds({
  samples,
}: {
  samples: IbisWaveform["data"]
}): number | undefined {
  const first = samples[0]
  const last = samples.at(-1)
  if (!first || !last) return undefined
  const firstVoltage = first[1]
  const swing = last[1] - firstVoltage
  if (swing === 0) return undefined

  const direction = Math.sign(swing)
  const startThreshold =
    (firstVoltage + swing * EDGE_START_FRACTION) * direction
  const endThreshold = (firstVoltage + swing * EDGE_END_FRACTION) * direction
  let startSeconds: number | undefined
  for (let i = 1; i < samples.length; i++) {
    const [fromSeconds, fromSampleVoltage] = samples[i - 1]
    const [toSeconds, toSampleVoltage] = samples[i]
    const fromVoltage = fromSampleVoltage * direction
    const toVoltage = toSampleVoltage * direction
    if (toVoltage < startThreshold) {
      startSeconds = undefined
      continue
    }
    if (toVoltage <= fromVoltage) continue

    const voltageChange = toVoltage - fromVoltage
    const elapsedSeconds = toSeconds - fromSeconds
    if (startSeconds === undefined && fromVoltage <= startThreshold)
      startSeconds =
        fromSeconds +
        ((startThreshold - fromVoltage) / voltageChange) * elapsedSeconds
    if (startSeconds === undefined || toVoltage < endThreshold) continue

    const endSeconds =
      fromSeconds +
      ((endThreshold - fromVoltage) / voltageChange) * elapsedSeconds
    return endSeconds - startSeconds
  }
  return undefined
}
