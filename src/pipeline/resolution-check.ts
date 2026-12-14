import { commonStrobe } from "./common-strobe"
import { commonWindow } from "./common-window"
import type { RoutedChannelSimulationView } from "./routed-pipeline"
import type { SamplingWindow } from "./sampling-window"
import type { StrobeTiming } from "./strobe-timing"
import { waveformDifference } from "./waveform-difference"

/** Absolute sensitivity screen in volts, independent of receiver protocol. */
const SCREEN_VOLTS = 0.01
/** One standard sampling step per bit when the bit duration sets the time grid. */
const SCREEN_BIT_FRACTION = 0.01
/** Permit timestamp roundoff from the raw file. */
const ROUNDING = 1e-8

/** Sensitivity of each recorded probe under time-only and space-only changes. */
interface ResolutionCheck {
  status: "stable" | "sensitive" | "undersampled"
  thresholdV: number
  outsideRailRange: boolean
  probes: {
    name: string
    timeMaxDeltaV: number
    spaceMaxDeltaV: number
    /** Largest simultaneous voltage difference between any two trials. */
    maxSpreadV: number
    worstCenterV?: number
    constantPatternMarginV?: number
    windowLossSeconds?: number
    decisionChanged: boolean
    commonWindow?: SamplingWindow
    commonStrobe?: StrobeTiming
  }[]
}

/** Compare on the union of adaptive timestamps. An incomplete time grid cannot pass the screen. */
export function resolutionCheck({
  base,
  time,
  space,
}: {
  base: RoutedChannelSimulationView
  time: RoutedChannelSimulationView
  space: RoutedChannelSimulationView
}): ResolutionCheck {
  const outsideRailRange = [base, time, space].some((run) =>
    run.measurements.some((m) => m.railRange?.outside),
  )
  let sparse = false
  for (const { id, capture, compiled } of [base, time, space]) {
    if (
      id !== base.id ||
      compiled.durationSeconds !== base.compiled.durationSeconds ||
      capture.probes.length !== base.capture.probes.length
    )
      throw new Error("Inconsistent resolution trial")
    const times = capture.timestampsSeconds
    const slack = compiled.durationSeconds * ROUNDING
    if (
      times.length < 2 ||
      Math.abs(times[0]) > slack ||
      Math.abs(times.at(-1)! - compiled.durationSeconds) > slack ||
      times.some(
        (t, i) =>
          !Number.isFinite(t) ||
          (i > 0 &&
            (t <= times[i - 1] ||
              t - times[i - 1] > compiled.stepSeconds + slack)),
      )
    )
      sparse = true
  }
  if (sparse || !base.capture.probes.length)
    return {
      status: "undersampled",
      thresholdV: SCREEN_VOLTS,
      outsideRailRange,
      probes: [],
    }
  const probes = base.capture.probes.map(
    ({ name, sourcePortId: expectedSourcePortId }, i) => {
      const traces = [base, time, space].map(({ capture }) => {
        const probe = capture.probes[i]
        if (probe.name !== name || probe.sourcePortId !== expectedSourcePortId)
          throw new Error("Resolution probe mismatch")
        return { times: capture.timestampsSeconds, values: probe.voltageLevels }
      })
      // A piecewise linear difference reaches its extremum at a knot of either trace.
      const [timeMaxDeltaV, spaceMaxDeltaV, betweenTrials] = [
        [0, 1],
        [0, 2],
        [1, 2],
      ].map(([a, b]) =>
        Math.max(
          waveformDifference({ sample: traces[a], reference: traces[b] }),
          waveformDifference({ sample: traces[b], reference: traces[a] }),
        ),
      )
      const maxSpreadV = Math.max(timeMaxDeltaV, spaceMaxDeltaV, betweenTrials)
      if (!Number.isFinite(maxSpreadV))
        throw new Error("Non-finite resolution difference")
      const margins = [base, time, space].map(
        (run) => run.measurements[i].margin,
      )
      const windows = margins.map((margin) => margin?.arrivalWindow)
      const shared = commonWindow(windows)
      let windowLossSeconds: number | undefined
      let timingSensitive = false
      if (shared && windows[0]) {
        const widest = Math.max(...windows.map((w) => w!.widthSeconds))
        windowLossSeconds = Math.max(0, widest - shared.widthSeconds)
        timingSensitive =
          windowLossSeconds > SCREEN_BIT_FRACTION * windows[0].periodSeconds
      }
      const strobes = [base, time, space].map(
        (run) => run.measurements[i].strobe,
      )
      const strobe = commonStrobe(strobes)
      const marginsAtClock = strobes.flatMap((s) => s?.minimumDataMarginV ?? [])
      const delayFields = [
        "minimumClockDelaySeconds",
        "maximumClockDelaySeconds",
        "peakToPeakClockDelaySeconds",
      ] as const
      const strobeChanged =
        delayFields.some((key) => {
          const values = strobes.flatMap((s) => s?.[key] ?? [])
          if (!values.length) return false
          if (values.length !== strobes.length) return true
          return (
            Math.max(...values) - Math.min(...values) >
            SCREEN_BIT_FRACTION * strobes[0]!.periodSeconds
          )
        }) ||
        Math.max(...marginsAtClock) - Math.min(...marginsAtClock) >
          SCREEN_VOLTS ||
        strobes.some((trial) => {
          const first = strobes[0]
          if (!first || !trial) return first !== trial
          if (
            trial.truncatedAfter !== first.truncatedAfter ||
            trial.completeEdges !== first.completeEdges ||
            trial.missedEdges !== first.missedEdges ||
            trial.ambiguousEdges !== first.ambiguousEdges ||
            trial.missedBits.some((bit, j) => bit !== first.missedBits[j]) ||
            trial.ambiguousBits.some(
              (bit, j) => bit !== first.ambiguousBits[j],
            ) ||
            trial.clockProbe !== first.clockProbe ||
            trial.clockCheck !== first.clockCheck ||
            trial.differentialThresholdV !== first.differentialThresholdV ||
            trial.periodSeconds !== first.periodSeconds
          )
            return true
          if (!strobe) {
            if (!trial.truncatedAfter) return false
            const before = strobes.flatMap((s) => s?.minimumBeforeSeconds ?? [])
            return (
              Math.max(...before) - Math.min(...before) >
              SCREEN_BIT_FRACTION * trial.periodSeconds
            )
          }
          const tolerance = SCREEN_BIT_FRACTION * trial.periodSeconds
          return (
            trial.minimumBeforeSeconds! - strobe.minimumBeforeSeconds! >
              tolerance ||
            trial.minimumAfterSeconds! - strobe.minimumAfterSeconds! > tolerance
          )
        })
      const decisionChanged =
        strobeChanged ||
        timingSensitive ||
        margins.some(
          (margin) =>
            margin?.missedCenters !== margins[0]?.missedCenters ||
            margin?.missedCenterBits.some(
              (bit, j) => bit !== margins[0]?.missedCenterBits[j],
            ) ||
            margin?.sampledBits !== margins[0]?.sampledBits ||
            (margin?.constantPatternMarginV ?? 0) < 0 !==
              (margins[0]?.constantPatternMarginV ?? 0) < 0,
        ) ||
        (windows.some((window) => window !== undefined) && !shared) ||
        (windows.some((window) => window && window.widthSeconds > 0) &&
          shared?.widthSeconds === 0)
      const comparison = {
        name,
        timeMaxDeltaV,
        spaceMaxDeltaV,
        maxSpreadV,
        decisionChanged,
        windowLossSeconds,
      }
      if (outsideRailRange)
        return {
          ...comparison,
          commonWindow: undefined,
          commonStrobe: undefined,
        }
      const checked: ResolutionCheck["probes"][number] = {
        ...comparison,
        commonWindow: shared,
        commonStrobe: strobe,
      }
      for (const key of ["worstCenterV", "constantPatternMarginV"] as const) {
        const values = margins.flatMap((m) => m?.[key] ?? [])
        if (values.length === margins.length) checked[key] = Math.min(...values)
      }
      return checked
    },
  )
  const sensitive = probes.some(
    (p) => p.decisionChanged || p.maxSpreadV > SCREEN_VOLTS,
  )
  return {
    status: sensitive ? "sensitive" : "stable",
    thresholdV: SCREEN_VOLTS,
    outsideRailRange,
    probes,
  }
}
