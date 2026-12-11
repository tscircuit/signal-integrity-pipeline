/** Per-bucket extremes in time order, so a narrow overshoot survives the reduction to about `limit` buckets. */
export function waveformSampleIndices({
  times,
  values,
  from,
  limit,
}: {
  times: readonly number[]
  values: readonly number[]
  from: number
  limit: number
}): number[] {
  const bucket = Math.max(1, Math.ceil((times.length - from) / limit))
  const kept: number[] = []
  for (let start = from; start < times.length; start += bucket) {
    const end = Math.min(times.length, start + bucket)
    let low = start
    let high = start
    for (let j = start + 1; j < end; j++) {
      if (values[j] < values[low]) low = j
      if (values[j] > values[high]) high = j
    }
    kept.push(
      ...[...new Set([start, low, high, end - 1])].sort((a, b) => a - b),
    )
  }
  return kept
}
