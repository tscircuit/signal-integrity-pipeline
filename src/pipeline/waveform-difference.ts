/** Samples from one probe in SI units, strictly increasing in time. */
interface Trace {
  times: readonly number[]
  values: readonly number[]
}

/** Maximum voltage discrepancy at one trace's knots against linear interpolation of the other. */
export function waveformDifference({
  sample,
  reference,
}: {
  sample: Trace
  reference: Trace
}): number {
  let j = 0
  let maximum = 0
  const { times, values } = reference
  for (const [i, t] of sample.times.entries()) {
    while (j + 1 < times.length - 1 && times[j + 1] < t) j++
    const fraction = Math.max(
      0,
      Math.min(1, (t - times[j]) / (times[j + 1] - times[j])),
    )
    const interpolated = values[j] + fraction * (values[j + 1] - values[j])
    maximum = Math.max(maximum, Math.abs(sample.values[i] - interpolated))
  }
  return maximum
}
