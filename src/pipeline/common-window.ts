import type { SampleInterval, SamplingWindow } from "./sampling-window"

/** Intersect every valid interval before choosing the widest fixed sampling delay. */
export function commonWindow(
  windows: readonly (SamplingWindow | undefined)[],
): SamplingWindow | undefined {
  const first = windows[0]
  if (!first) return undefined
  let intervals = first.intervals
  let completeBits = first.completeBits
  for (const window of windows.slice(1)) {
    if (!window) return undefined
    // Keep constraints from every extra tail bit. A positive intersection
    // remains usable over at least the shared prefix of complete bits.
    completeBits = Math.min(completeBits, window.completeBits)
    const next: SampleInterval[] = []
    let j = 0
    for (const left of intervals) {
      while (
        j < window.intervals.length &&
        window.intervals[j].endSeconds <= left.startSeconds
      )
        j++
      for (let k = j; k < window.intervals.length; k++) {
        const right = window.intervals[k]
        if (right.startSeconds >= left.endSeconds) break
        const startSeconds = Math.max(left.startSeconds, right.startSeconds)
        const endSeconds = Math.min(left.endSeconds, right.endSeconds)
        if (endSeconds > startSeconds) next.push({ startSeconds, endSeconds })
      }
    }
    intervals = next
  }
  let startSeconds = 0
  let widthSeconds = 0
  for (const span of intervals) {
    const width = span.endSeconds - span.startSeconds
    if (width <= widthSeconds) continue
    widthSeconds = width
    startSeconds = span.startSeconds
  }
  return {
    completeBits,
    intervals,
    widthSeconds,
    startSeconds,
    endSeconds: startSeconds + widthSeconds,
  }
}
