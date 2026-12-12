import type { Board, Experiment } from "../model"
import { commonStrobe } from "./common-strobe"
import { commonWindow } from "./common-window"
import type { RoutedInspection } from "./routed-pipeline"
import type { SamplingWindow } from "./sampling-window"
import type { StrobeTiming } from "./strobe-timing"

/** A complete inspection for one board-wide vendor column. */
export interface CornerRun {
  corner: NonNullable<Board["ibisCorner"]>
  result: RoutedInspection
}

/** Signed voltage and the vendor column that produced it. */
interface Extreme {
  corner: CornerRun["corner"]
  volts: number
}

/** Observed extremes for one probe present in every inspection. */
interface ProbeExtremes {
  id: Experiment["id"]
  name: string
  outsideRailRange: boolean
  peak: Extreme
  trough: Extreme
  commonWindow?: SamplingWindow
  commonStrobe?: StrobeTiming
  center?: Extreme
  constantPattern?: Extreme
}

/** Compare like probes only. A missing margin in any run precludes a three-corner margin. */
export function cornerExtremes(runs: readonly CornerRun[]): ProbeExtremes[] {
  const extremes: ProbeExtremes[] = []
  for (const { id, capture } of runs[0].result.channelSimulations) {
    const outsideRailRange = runs.some(({ result }) => {
      const run = result.channelSimulations.find((channel) => channel.id === id)
      return (
        run?.resolutionCheck?.outsideRailRange ||
        run?.measurements.some((m) => m.railRange?.outside)
      )
    })
    for (const { name, sourcePortId } of capture.probes) {
      const points = runs.map(({ corner, result }) => {
        const run = result.channelSimulations.find(
          (channel) => channel.id === id,
        )
        const index = run?.capture.probes.findIndex(
          (probe) => probe.name === name && probe.sourcePortId === sourcePortId,
        )
        if (!run || index === undefined || index < 0) return undefined
        let window: SamplingWindow | undefined =
          run.measurements[index].margin?.arrivalWindow
        let strobe = run.measurements[index].strobe
        if (run.resolutionCheck) {
          window = run.resolutionCheck.probes[index]?.commonWindow
          strobe = run.resolutionCheck.probes[index]?.commonStrobe
        }
        return {
          window,
          strobe,
          corner,
          duration: run.compiled.durationSeconds,
          status: run.resolutionCheck?.status,
          measurement: run.measurements[index],
        }
      })
      const present = points.filter((point) => point !== undefined)
      if (present.length !== runs.length) continue
      const peaks = present.map(({ corner, measurement }) => ({
        corner,
        volts: measurement.maximumV,
      }))
      const troughs = present.map(({ corner, measurement }) => ({
        corner,
        volts: measurement.minimumV,
      }))
      const row: ProbeExtremes = {
        id,
        name,
        outsideRailRange,
        peak: peaks.sort((a, b) => b.volts - a.volts)[0],
        trough: troughs.sort((a, b) => a.volts - b.volts)[0],
      }
      if (outsideRailRange) {
        extremes.push(row)
        continue
      }
      const windows = present.map((p) => p.window)
      if (
        present.every(
          (p) =>
            p.duration === present[0].duration &&
            p.status === present[0].status &&
            (!p.status || p.status === "stable"),
        )
      ) {
        row.commonWindow = commonWindow(windows)
        row.commonStrobe = commonStrobe(present.map((p) => p.strobe))
      }
      for (const key of ["worstCenterV", "constantPatternMarginV"] as const) {
        const candidates = present.flatMap(({ corner, measurement }) => {
          const volts = measurement.margin?.[key]
          if (volts === undefined) return []
          return [{ corner, volts }]
        })
        if (candidates.length !== runs.length) continue
        const minimum = candidates.sort((a, b) => a.volts - b.volts)[0]
        if (key === "worstCenterV") row.center = minimum
        else row.constantPattern = minimum
      }
      extremes.push(row)
    }
  }
  return extremes
}
