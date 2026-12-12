/** One uninterrupted range of valid sample delays from a bit boundary. */
export interface SampleInterval {
  startSeconds: number
  endSeconds: number
}

/** Widest continuous phase interval meeting both logic guides across all complete bits. */
export interface SamplingWindow extends SampleInterval {
  intervals: SampleInterval[]
  completeBits: number
  widthSeconds: number
}

/** Subtract invalid portions of linear waveform segments folded onto the transmitter bit period. */
export function samplingWindow({
  times,
  values,
  bits,
  repeat,
  offset,
  period,
  slack,
  low,
  high,
}: {
  times: readonly number[]
  values: readonly number[]
  bits: string
  repeat: boolean
  offset: number
  period: number
  slack: number
  low: number
  high: number
}): SamplingWindow | undefined {
  const invalid: { start: number; end: number }[] = []
  const first = Math.max(0, Math.ceil((times[0] - offset - slack) / period))
  let stop = Math.floor((times[times.length - 1] - offset + slack) / period)
  if (!repeat) stop = Math.min(stop, bits.length)
  if (stop - first < 2) return undefined
  let zeros = 0
  let i = 1
  for (let bit = first; bit < stop; bit++) {
    const start = offset + bit * period
    const one = bits[bit % bits.length] === "1"
    if (!one) zeros++
    while (i < times.length && times[i] <= start) i++
    for (; i < times.length && times[i - 1] < start + period; i++) {
      let left = low - values[i - 1]
      let right = low - values[i]
      if (one) {
        left = values[i - 1] - high
        right = values[i] - high
      }
      if (left < 0 || right < 0) {
        let a = times[i - 1] - start
        let b = times[i] - start
        if (left >= 0) a += ((b - a) * left) / (left - right)
        else if (right >= 0) b = a + ((b - a) * left) / (left - right)
        a = Math.max(0, a)
        b = Math.min(period, b)
        if (b > a) invalid.push({ start: a, end: b })
      }
      if (times[i] >= start + period) break
    }
  }
  if (!zeros || zeros === stop - first) return undefined
  invalid.sort((a, b) => a.start - b.start)
  invalid.push({ start: period, end: period })
  const intervals: SampleInterval[] = []
  let cursor = 0
  let startSeconds = 0
  let widthSeconds = 0
  for (const span of invalid) {
    if (span.start - cursor > slack)
      intervals.push({ startSeconds: cursor, endSeconds: span.start })
    if (span.start - cursor > widthSeconds) {
      startSeconds = cursor
      widthSeconds = span.start - cursor
    }
    cursor = Math.max(cursor, span.end)
  }
  if (widthSeconds <= slack)
    return {
      intervals,
      completeBits: stop - first,
      startSeconds: 0,
      endSeconds: 0,
      widthSeconds: 0,
    }
  return {
    intervals,
    completeBits: stop - first,
    startSeconds,
    endSeconds: startSeconds + widthSeconds,
    widthSeconds,
  }
}
