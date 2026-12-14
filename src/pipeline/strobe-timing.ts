import type { Control } from "../model"
import { MILLISECONDS_PER_SECOND } from "./milliseconds-per-second"

/** Validity around observed clock edges. Times are available intervals before subtracting device requirements. */
export interface StrobeTiming {
  clockProbe: string
  clockCheck: "logic-bands" | "zero-crossing-only" | "differential-swing"
  differentialThresholdV?: number
  periodSeconds: number
  completeEdges: number
  ambiguousEdges: number
  missedEdges: number
  ambiguousBits: number[]
  missedBits: number[]
  /** Smallest signed data margin sampled at a swing-qualified clock crossing. */
  minimumDataMarginV?: number
  /** Delays from commanded edges, including package and buffer latency. */
  minimumClockDelaySeconds?: number
  maximumClockDelaySeconds?: number
  /** Largest within-capture delay range, excluding shifts between corners. */
  peakToPeakClockDelaySeconds?: number
  truncatedAfter?: true
  minimumBeforeSeconds?: number
  minimumAfterSeconds?: number
}

/** Measure data validity around one observed midpoint crossing per complete clock launch interval. */
export function strobeTiming({
  clockProbe,
  times,
  clock,
  clockGuides,
  data,
  low,
  high,
  stimulus,
}: {
  clockProbe: string
  times: readonly number[]
  clock: readonly number[]
  clockGuides?: { low: number; high: number; differential?: boolean }
  data: readonly number[]
  low: number
  high: number
  stimulus: Control["stimuli"][number]
}): StrobeTiming | undefined {
  let midpoint = 0
  let clockCheck: StrobeTiming["clockCheck"] = "zero-crossing-only"
  if (clockGuides) {
    midpoint = (clockGuides.low + clockGuides.high) / 2
    clockCheck = "logic-bands"
    if (clockGuides.differential) clockCheck = "differential-swing"
  }
  const period = stimulus.bit_duration_ms / MILLISECONDS_PER_SECOND
  const offset = stimulus.start_time_ms / MILLISECONDS_PER_SECOND
  const { bits, repeat } = stimulus.transmission_pattern
  const slack = Number.EPSILON * times.at(-1)! * 8
  const result: StrobeTiming = {
    clockProbe,
    clockCheck,
    periodSeconds: period,
    completeEdges: 0,
    ambiguousEdges: 0,
    missedEdges: 0,
    ambiguousBits: [],
    missedBits: [],
  }
  if (clockGuides?.differential)
    result.differentialThresholdV = clockGuides.high
  let earliest = Infinity
  let latest = -Infinity
  let observedTail = Infinity
  let cursor = 1
  let phase = 0
  // A 01 clock starts low. The first launched edge is on data bit one.
  for (let bit = 1; repeat || bit < bits.length; bit++) {
    const launch = offset + (bit + 0.5) * period
    const start = launch + phase
    let end = start + period
    if (Math.max(launch + period, end) > times.at(-1)! + slack) break
    // The next rising command bounds the search for the first rising edge.
    const first = bit === 1 && clockGuides !== undefined
    if (first) end = launch + 2 * period
    let edge = -1
    let at = 0
    while (cursor < times.length) {
      const a = clock[cursor - 1]
      const b = clock[cursor]
      // Linear interpolation has infinitely many crossing times on this
      // segment. Choosing either endpoint can invent setup or hold time.
      if (
        a === midpoint &&
        b === midpoint &&
        times[cursor] > start &&
        times[cursor - 1] < end
      )
        edge = -2
      if (a < midpoint !== b < midpoint) {
        const t =
          times[cursor - 1] +
          ((times[cursor] - times[cursor - 1]) * (midpoint - a)) / (b - a)
        if (t >= end - slack) break
        if (t >= start - slack) {
          // Lock once. Adjacent search windows meet halfway between predicted
          // crossings, so small variations can straddle a transmit boundary.
          if (first && edge === -1 && b > a) {
            phase = t - launch - period / 2
            end = t + period / 2
          }
          if (edge !== -1 || b > a !== (bit % 2 === 1)) edge = -2
          else edge = cursor
          at = t
        }
      }
      if (times[cursor] >= end) break
      cursor++
    }
    result.completeEdges++
    // Follow the received swing to each band, stopping at the next
    // midpoint recrossing even if it falls outside the launch interval.
    if (edge > 0 && clockGuides) {
      let before = edge - 1
      let after = edge
      const rising = bit % 2 === 1
      while (
        before > 0 &&
        clock[before - 1] < midpoint === rising &&
        clock[before] > clockGuides.low &&
        clock[before] < clockGuides.high
      )
        before--
      while (
        after + 1 < clock.length &&
        clock[after + 1] < midpoint !== rising &&
        clock[after] > clockGuides.low &&
        clock[after] < clockGuides.high
      )
        after++
      if (
        Math.min(clock[before], clock[after]) > clockGuides.low ||
        Math.max(clock[before], clock[after]) < clockGuides.high
      )
        edge = -2
    }
    if (edge < 0) {
      result.ambiguousBits.push(bit)
      result.ambiguousEdges++
      continue
    }
    const delay = at - launch
    earliest = Math.min(earliest, delay)
    latest = Math.max(latest, delay)
    const one = bits[bit % bits.length] === "1"
    let limit = low
    let sign = -1
    if (one) {
      limit = high
      sign = 1
    }
    const fraction = (at - times[edge - 1]) / (times[edge] - times[edge - 1])
    const v = data[edge - 1] + fraction * (data[edge] - data[edge - 1])
    const margin = sign * (v - limit)
    if (clockGuides)
      result.minimumDataMarginV = Math.min(
        result.minimumDataMarginV ?? Infinity,
        margin,
      )
    if (margin < 0) {
      result.missedBits.push(bit)
      result.missedEdges++
      continue
    }
    if (!clockGuides) continue
    for (const direction of [-1, 1]) {
      let i = edge
      if (direction < 0) i--
      let previous = at
      let value = v
      let boundary = at
      while (i >= 0 && i < times.length) {
        boundary = times[i]
        if (sign * (data[i] - limit) < 0) {
          boundary =
            previous +
            ((boundary - previous) * (limit - value)) / (data[i] - value)
          break
        }
        if (Math.abs(boundary - at) >= period) break
        previous = boundary
        value = data[i]
        i += direction
      }
      const duration = Math.min(period, Math.abs(boundary - at))
      // Reaching the capture boundary only gives a lower bound on validity.
      if (i === times.length && duration < period - slack) {
        observedTail = Math.min(observedTail, duration)
        continue
      }
      if (direction < 0)
        result.minimumBeforeSeconds = Math.min(
          result.minimumBeforeSeconds ?? Infinity,
          duration,
        )
      else
        result.minimumAfterSeconds = Math.min(
          result.minimumAfterSeconds ?? Infinity,
          duration,
        )
    }
  }
  if (!result.completeEdges) return undefined
  if (!clockGuides) return result
  if (result.ambiguousEdges) delete result.minimumDataMarginV
  else {
    result.minimumClockDelaySeconds = earliest
    result.maximumClockDelaySeconds = latest
    if (result.completeEdges > 1)
      result.peakToPeakClockDelaySeconds = latest - earliest
  }
  if (result.ambiguousEdges || result.missedEdges) {
    delete result.minimumBeforeSeconds
    delete result.minimumAfterSeconds
    return result
  }
  if (observedTail < (result.minimumAfterSeconds ?? Infinity)) {
    result.truncatedAfter = true
    delete result.minimumAfterSeconds
  }
  return result
}
