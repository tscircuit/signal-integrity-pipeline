import type { Capture, Experiment } from "../model"
import { receiverThreshold } from "../simulation"

import { forwardedClock } from "./forwarded-clock"
import { type ReceiverMargin, receiverMargin } from "./receiver-margin"
import type { StrobeTiming } from "./strobe-timing"

/** Whole-capture extrema and entries into the model's scalar high and low bands. */
export interface ProbeMeasurement {
  name: string
  minimumV: number
  maximumV: number
  swingV: number
  railRange?: { lowV: number; highV: number; outside: boolean }
  unresolvedReturn?: true
  strobe?: StrobeTiming
  margin?: ReceiverMargin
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
  const transitions = experiment.deck?.evidence.transitions
  const unresolved =
    Array.isArray(transitions) && transitions.some((t) => t.unresolvedReturn)
  const times = capture.timestampsSeconds
  const stimuli = experiment.controls[experiment.id]?.stimuli ?? []
  const measurements = capture.probes.map(
    ({ name, sourcePortId, voltageLevels: values }, index) => {
      if (!values.length || values.length !== times.length)
        throw new Error("Invalid probe sample count")
      let guides: ProbeMeasurement["guides"]
      const path = experiment.receiverPaths.find(
        (p) => p.toSourcePortId === sourcePortId,
      )
      const drive = stimuli.find(
        (d) =>
          d.name === path?.channelName &&
          d.source_port_id === path?.fromSourcePortId,
      )
      // A receiver guide applies only to the declared local reference, never its global-ground leg copies.
      const reference = experiment.deck?.probes[index]?.referenceSourceId
      const declared = experiment.netlist?.probes.find(
        (p) => p.signalSourceId === sourcePortId,
      )
      if (
        path &&
        experiment.netlist &&
        declared &&
        reference === declared.referenceSourceId
      ) {
        const model = experiment.netlist.models.find((m) =>
          m.metadata.pins.some((p) => p.port === sourcePortId),
        )
        const positive = model?.metadata.pins.find(
          (p) => p.port === sourcePortId,
        )
        if (positive && positive.references.pulldown === reference) {
          const band = receiverThreshold({
            models: experiment.netlist.models,
            ibisSources: experiment.ibisSources,
            receivers: new Set([sourcePortId]),
          })
          if (band && band.high > band.low)
            guides = { ...band, highEntries: 0, lowEntries: 0 }
        } else if (positive && model) {
          const negative = model.metadata.pins.find((p) => p.port === reference)
          const swing = model.metadata.differentialPins.find(
            (pair) =>
              pair.pin === positive.physicalPin &&
              pair.invertedPin === negative?.physicalPin,
          )?.voltage
          if (swing && swing > 0)
            guides = { low: -swing, high: swing, highEntries: 0, lowEntries: 0 }
        }
      }
      let minimumV = Infinity
      let maximumV = -Infinity
      for (const [i, v] of values.entries()) {
        if (!Number.isFinite(v)) throw new Error("Non-finite probe voltage")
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
            ((times[i] - times[i - 1]) * (guides.low - previous)) /
              (v - previous)
        }
      }
      const result: ProbeMeasurement = {
        name,
        minimumV,
        maximumV,
        swingV: maximumV - minimumV,
        guides,
      }
      const railPort = experiment.deck?.probes[index]?.dieRailPort
      if (railPort !== undefined) {
        const range = experiment.modeling.railRanges?.[railPort]
        // Allow numerical roundoff on ideal sources at the endpoint columns.
        const toleranceV = 1e-8
        if (range)
          result.railRange = {
            ...range,
            outside:
              minimumV < range.lowV - toleranceV ||
              maximumV > range.highV + toleranceV,
          }
      }
      if (unresolved) {
        result.unresolvedReturn = true
        return result
      }
      if (guides && drive)
        result.margin = receiverMargin({
          stimulus: drive,
          times,
          values,
          low: guides.low,
          high: guides.high,
        })
      return result
    },
  )
  return forwardedClock({ capture, measurements, experiment })
}
