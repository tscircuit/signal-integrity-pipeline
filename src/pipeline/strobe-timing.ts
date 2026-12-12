import type { Control } from "../model"
import { MILLISECONDS_PER_SECOND } from "./milliseconds-per-second"

/** Validity around observed clock edges. Times are available intervals before subtracting device requirements. */
export interface StrobeTiming {
  clockProbe: string
  completeEdges: number
  ambiguousEdges: number
  missedEdges: number
  minimumBeforeSeconds?: number
  minimumAfterSeconds?: number
}

/** Measure data validity around one observed midpoint crossing per complete clock launch interval. */
export function strobeTiming({
  clockProbe,
  times,
  clock,
  midpoint,
  data,
  low,
  high,
  stimulus,
}: {
  clockProbe: string
  times: readonly number[]
  clock: readonly number[]
  midpoint: number
  data: readonly number[]
  low: number
  high: number
  stimulus: Control["stimuli"][number]
}): StrobeTiming | undefined {
  const period = stimulus.bit_duration_ms / MILLISECONDS_PER_SECOND
  const offset = stimulus.start_time_ms / MILLISECONDS_PER_SECOND
  const { bits, repeat } = stimulus.transmission_pattern
  const slack = Number.EPSILON * times.at(-1)! * 8
  const result: StrobeTiming = {
    clockProbe,
    completeEdges: 0,
    ambiguousEdges: 0,
    missedEdges: 0,
  }
  let cursor = 1
  // A 01 clock starts low. The first launched edge is on data bit one.
  for (let bit = 1; repeat || bit < bits.length; bit++) {
    const launch = offset + (bit + 0.5) * period
    if (launch + period > times.at(-1)! + slack) break
    result.completeEdges++
    let edge = -1
    let at = 0
    while (cursor < times.length) {
      const a = clock[cursor - 1]
      const b = clock[cursor]
      if (a < midpoint !== b < midpoint) {
        const t =
          times[cursor - 1] +
          ((times[cursor] - times[cursor - 1]) * (midpoint - a)) / (b - a)
        if (t >= launch + period - slack) break
        if (t >= launch - slack) {
          if (edge !== -1 || b > a !== (bit % 2 === 1)) edge = -2
          else edge = cursor
          at = t
        }
      }
      if (times[cursor] >= launch + period) break
      cursor++
    }
    if (edge < 0) {
      result.ambiguousEdges++
      continue
    }
    const one = bits[bit % bits.length] === "1"
    let limit = low
    let sign = -1
    if (one) {
      limit = high
      sign = 1
    }
    const fraction = (at - times[edge - 1]) / (times[edge] - times[edge - 1])
    const v = data[edge - 1] + fraction * (data[edge] - data[edge - 1])
    if (sign * (v - limit) < 0) {
      result.missedEdges++
      continue
    }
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
  if (result.ambiguousEdges || result.missedEdges)
    return {
      clockProbe,
      completeEdges: result.completeEdges,
      ambiguousEdges: result.ambiguousEdges,
      missedEdges: result.missedEdges,
    }
  return result
}
