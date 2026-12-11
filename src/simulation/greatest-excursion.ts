import { excursion } from "./excursion"
import {
  LOWER_BAND_QUANTILE,
  UPPER_BAND_QUANTILE,
  type WaveformSeries,
} from "./waveform-visual-shared"

/** Find the far-end waveform that moves farthest outside the common voltage band. */
export function greatestExcursion({
  series,
  from,
}: {
  series: WaveformSeries[]
  from: number
}): WaveformSeries {
  const levels = series.flatMap(({ entry }) => entry.voltageLevels.slice(from))
  levels.sort((a, b) => a - b)
  const low = levels[Math.floor(levels.length * LOWER_BAND_QUANTILE)]
  const high = levels[Math.floor(levels.length * UPPER_BAND_QUANTILE)]
  return series.reduce((worst, candidate) => {
    const candidateExcursion = excursion({
      levels: candidate.entry.voltageLevels.slice(from),
      low,
      high,
    })
    const worstExcursion = excursion({
      levels: worst.entry.voltageLevels.slice(from),
      low,
      high,
    })
    if (candidateExcursion > worstExcursion) return candidate
    return worst
  })
}
