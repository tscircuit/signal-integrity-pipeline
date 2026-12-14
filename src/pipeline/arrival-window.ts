import { type SamplingWindow, samplingWindow } from "./sampling-window"

/** Sampling delays from each transmitted boundary, including the first observed transition latency. */
export interface ArrivalWindow extends SamplingWindow {
  periodSeconds: number
  delaySeconds: number
}

/** Anchor alignment once to the first commanded edge. Never search later cycles for a better opening. */
export function arrivalWindow(
  input: Parameters<typeof samplingWindow>[0],
): ArrivalWindow | "ambiguous" | undefined {
  const { bits, times, values, low, high, period, offset, slack } = input
  const rising = bits[0] === "0"
  let change = bits.indexOf("0")
  if (rising) change = bits.indexOf("1")
  if (change < 1) return undefined
  const launch = offset + change * period
  const midpoint = (low + high) / 2
  let armed = false
  for (let i = 1; i < times.length; i++) {
    if (times[i] < launch - slack) continue
    const a = values[i - 1]
    const b = values[i]
    if (!armed) {
      const fraction = Math.max(
        0,
        (launch - times[i - 1]) / (times[i] - times[i - 1]),
      )
      const initial = a + fraction * (b - a)
      if (
        times[i - 1] > launch + slack ||
        (rising && initial > low) ||
        (!rising && initial < high)
      )
        return undefined
      armed = true
    }
    if (rising && (a >= midpoint || b < midpoint)) continue
    if (!rising && (a <= midpoint || b > midpoint)) continue
    // A single midpoint knot can be a crossing. A plateau has no unique
    // time, and a reversal before reaching the target band may be noise.
    let j = i
    if (b === midpoint) j++
    for (; j < values.length; j++) {
      const v = values[j]
      if (rising) {
        if (v <= midpoint) return "ambiguous"
        if (v >= high) break
      } else {
        if (v >= midpoint) return "ambiguous"
        if (v <= low) break
      }
    }
    if (j === values.length) return "ambiguous"
    const crossing =
      times[i - 1] + ((times[i] - times[i - 1]) * (midpoint - a)) / (b - a)
    // Another command of the same polarity makes a missing pulse
    // indistinguishable from a long flight time without an external reference.
    let commands = bits
    if (input.repeat) commands += bits
    const next = commands.indexOf(bits.slice(change - 1, change + 1), change)
    if (next >= 0 && crossing + slack >= offset + (next + 1) * period)
      return "ambiguous"
    const delaySeconds = Math.max(0, crossing - launch)
    const window = samplingWindow({ ...input, offset: offset + delaySeconds })
    if (!window) return undefined
    return {
      ...window,
      delaySeconds,
      periodSeconds: period,
      intervals: window.intervals.map(({ startSeconds, endSeconds }) => ({
        startSeconds: startSeconds + delaySeconds,
        endSeconds: endSeconds + delaySeconds,
      })),
      startSeconds: window.startSeconds + delaySeconds,
      endSeconds: window.endSeconds + delaySeconds,
    }
  }
  return undefined
}
