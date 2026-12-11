import { extent } from "./extent"
import { plotX } from "./plot-x"
import { plotY } from "./plot-y"
import { waveformSampleIndices } from "./waveform-sample-indices"
import {
  EYE_INTERVALS,
  EYE_SAMPLE_BUCKETS,
  TRANSIENT_SAMPLE_BUCKETS,
  type WaveformCurveContext,
  type WaveformRun,
} from "./waveform-visual-shared"

/** One probe's curve, cut at every fold of the eye. */
export function waveformCurve({
  curveLevels,
  periodSeconds,
  context,
}: {
  curveLevels: readonly number[]
  periodSeconds: number
  context: WaveformCurveContext
}): WaveformRun[] {
  const { coordinates, times, from, eye } = context
  if (!eye) {
    const indices = waveformSampleIndices({
      times,
      values: curveLevels,
      from,
      limit: TRANSIENT_SAMPLE_BUCKETS,
    })
    return [
      indices.map((j) => ({
        x: plotX({ coordinates, time: times[j] }),
        y: plotY({ coordinates, voltage: curveLevels[j] }),
      })),
    ]
  }
  const middle = extent(curveLevels).reduce((a, b) => a + b) / 2
  const crossing = curveLevels.findIndex(
    (level, j) => j > 0 && (curveLevels[j - 1] - middle) * (level - middle) < 0,
  )
  let origin = 0
  if (crossing > 0) origin = times[crossing]
  origin -= periodSeconds / 2
  const runs: WaveformRun[] = [[]]
  let last = -1
  const indices = waveformSampleIndices({
    times,
    values: curveLevels,
    from: 0,
    limit: EYE_SAMPLE_BUCKETS,
  })
  for (const j of indices) {
    const interval = (times[j] - origin) / periodSeconds
    const phase = ((interval % EYE_INTERVALS) + EYE_INTERVALS) % EYE_INTERVALS
    if (phase < last) runs.push([])
    runs.at(-1)!.push({
      x: plotX({ coordinates, time: phase }),
      y: plotY({ coordinates, voltage: curveLevels[j] }),
    })
    last = phase
  }
  return runs.filter((run) => run.length > 1)
}
