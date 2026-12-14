import type { Control } from "../model"
import { type ArrivalWindow, arrivalWindow } from "./arrival-window"
import { MILLISECONDS_PER_SECOND } from "./milliseconds-per-second"

import { type SamplingWindow, samplingWindow } from "./sampling-window"

/** Voltage headroom relative to the commanded level on an unshifted transmitter clock. */
export interface ReceiverMargin {
  ambiguousArrival?: true
  arrivalWindow?: ArrivalWindow
  samplingWindow?: SamplingWindow
  sampledBits: number
  missedCenters: number
  missedCenterBits: number[]
  worstCenterV?: number
  worstCenterSeconds?: number
  constantPatternMarginV?: number
  outsideBandSeconds?: number
}

/** Interpolate actual solver knots at bit centers. For constant patterns also integrate time outside the requested logic band. */
export function receiverMargin({
  stimulus,
  times,
  values,
  low,
  high,
}: {
  stimulus: Control["stimuli"][number]
  times: readonly number[]
  values: readonly number[]
  low: number
  high: number
}): ReceiverMargin | undefined {
  const { bits, repeat } = stimulus.transmission_pattern
  const period = stimulus.bit_duration_ms / MILLISECONDS_PER_SECOND
  if (!Number.isFinite(period) || !(period > 0) || !bits.length)
    throw new Error("Invalid receiver stimulus")
  // Allow roundoff when subtracting adjacent solver times and converting milliseconds.
  const slack = Number.EPSILON * Math.max(period, times.at(-1) ?? 0) * 8
  const offset = stimulus.start_time_ms / MILLISECONDS_PER_SECOND
  if (
    !Number.isFinite(offset) ||
    times.length < 2 ||
    times.some(
      (t, i) =>
        !Number.isFinite(t) ||
        (i > 0 && (t <= times[i - 1] || t - times[i - 1] > period + slack)),
    )
  )
    return undefined
  const result: ReceiverMargin = {
    sampledBits: 0,
    missedCenters: 0,
    missedCenterBits: [],
  }
  const constant = !bits.includes("0") || !bits.includes("1")
  const highBit = bits[0] === "1"
  let worst = Infinity
  let outside = 0
  let bit = 0
  for (const [i, v] of values.entries()) {
    if (constant) {
      let margin = low - v
      if (highBit) margin = v - high
      worst = Math.min(worst, margin)
      if (i > 0) {
        let previous = low - values[i - 1]
        if (highBit) previous = values[i - 1] - high
        const dt = times[i] - times[i - 1]
        if (margin < 0 && previous < 0) outside += dt
        else if (margin < 0 || previous < 0)
          outside +=
            (dt * -Math.min(previous, margin)) / Math.abs(margin - previous)
      }
    }
    if (!i) continue
    while (repeat || bit < bits.length) {
      const center = offset + (bit + 0.5) * period
      if (center > times[i] + slack) break
      if (center < times[i - 1] - slack) {
        bit++
        continue
      }
      const value =
        values[i - 1] +
        ((v - values[i - 1]) * (center - times[i - 1])) /
          (times[i] - times[i - 1])
      let margin = low - value
      if (bits[bit % bits.length] === "1") margin = value - high
      if (result.worstCenterV === undefined || margin < result.worstCenterV) {
        result.worstCenterV = margin
        result.worstCenterSeconds = center
      }
      if (margin < 0) result.missedCenterBits.push(bit)
      result.sampledBits++
      bit++
    }
  }
  result.missedCenters = result.missedCenterBits.length
  if (constant) {
    result.constantPatternMarginV = worst
    result.outsideBandSeconds = outside
  }
  if (!constant) {
    const input = {
      times,
      values,
      bits,
      repeat,
      offset,
      period,
      slack,
      low,
      high,
    }
    result.samplingWindow = samplingWindow(input)
    const arrival = arrivalWindow(input)
    if (arrival === "ambiguous") result.ambiguousArrival = true
    else result.arrivalWindow = arrival
  }
  return result
}
