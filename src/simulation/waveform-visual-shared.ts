import type { Point, Viewbox } from "graphics-debug"
import type { Capture } from "../model"

/** The minimum and maximum voltages among a set of samples. */
type SampleExtent = [low: number, high: number]

/** Every eye fold spans two bit periods. */
const EYE_INTERVALS = 2

/** One vertical envelope band for each time bucket. */
const ENVELOPE_COLUMNS = 300

/** A visible voltage curve and its index in the requested probe order. */
interface WaveformSeries {
  entry: Capture["probes"][number]
  index: number
}

/** The shared sample and axis inputs for drawing all waveforms in the pane. */
interface WaveformCurveContext {
  coordinates: PlotCoordinates
  times: readonly number[]
  from: number
  eye: boolean
}

interface EnvelopeInput {
  series: WaveformSeries[]
  curveContext: WaveformCurveContext
  unit: number
  start: number
  durationSeconds: number
}

/** Use the middle 90% of samples as the common voltage band. */
const LOWER_BAND_QUANTILE = 0.05

const UPPER_BAND_QUANTILE = 0.95

interface PlotCoordinates {
  plot: Viewbox
  bottom: number
  top: number
  origin: number
  timeSpan: number
}

/** Points in one continuous segment of a plotted waveform. */
type WaveformRun = Point[]

/** Cap display sampling while keeping more detail in the multi-run eye. */
const TRANSIENT_SAMPLE_BUCKETS = 700

const EYE_SAMPLE_BUCKETS = 2500

export {
  type SampleExtent,
  type EnvelopeInput,
  ENVELOPE_COLUMNS,
  type WaveformSeries,
  LOWER_BAND_QUANTILE,
  UPPER_BAND_QUANTILE,
  type PlotCoordinates,
  EYE_INTERVALS,
  type WaveformCurveContext,
  type WaveformRun,
  TRANSIENT_SAMPLE_BUCKETS,
  EYE_SAMPLE_BUCKETS,
}
