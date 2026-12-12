import type { Capture, Experiment } from "../model"
import { receiverThreshold } from "../simulation"

/** Whole-capture extrema and entries into the model's scalar high and low bands. */
export interface ProbeMeasurement {
  name: string
  minimumV: number
  maximumV: number
  swingV: number
  guides?: {
    low: number
    high: number
    highEntries: number
    lowEntries: number
    firstHighSeconds?: number
    firstLowSeconds?: number
  }
}

/** Interpolate crossings on the actual adaptive grid. Starting inside a band is not an entry. */
export function probeMeasurements({
  capture,
  experiment,
}: {
  capture: Capture
  experiment: Experiment
}): ProbeMeasurement[] {
  const times = capture.timestampsSeconds
  const receivers = new Set(
    experiment.receiverPaths.map((path) => path.toSourcePortId),
  )
  return capture.probes.map(({ name, sourcePortId, voltageLevels: values }) => {
    if (!values.length || values.length !== times.length)
      throw new Error("Invalid probe sample count")
    let guides: ProbeMeasurement["guides"]
    if (receivers.has(sourcePortId) && experiment.netlist) {
      const band = receiverThreshold({
        models: experiment.netlist.models,
        ibisSources: experiment.ibisSources,
        receivers: new Set([sourcePortId]),
      })
      if (band && band.high > band.low)
        guides = { ...band, highEntries: 0, lowEntries: 0 }
    }
    let minimumV = Infinity
    let maximumV = -Infinity
    for (const [i, v] of values.entries()) {
      minimumV = Math.min(minimumV, v)
      maximumV = Math.max(maximumV, v)
      if (!guides || !i) continue
      const previous = values[i - 1]
      if (previous < guides.high && v >= guides.high) {
        guides.highEntries++
        guides.firstHighSeconds ??=
          times[i - 1] +
          ((times[i] - times[i - 1]) * (guides.high - previous)) /
            (v - previous)
      }
      if (previous > guides.low && v <= guides.low) {
        guides.lowEntries++
        guides.firstLowSeconds ??=
          times[i - 1] +
          ((times[i] - times[i - 1]) * (guides.low - previous)) / (v - previous)
      }
    }
    return { name, minimumV, maximumV, swingV: maximumV - minimumV, guides }
  })
}
