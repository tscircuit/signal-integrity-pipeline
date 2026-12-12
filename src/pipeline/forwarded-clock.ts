import { endpointPorts } from "../board"
import type { Capture, Experiment } from "../model"
import type { ProbeMeasurement } from "./probe-measurements"
import { strobeTiming } from "./strobe-timing"

/** Compare like probe locations for a single explicitly declared half-bit clock. */
export function forwardedClock({
  experiment,
  capture,
  measurements,
}: {
  experiment: Experiment
  capture: Capture
  measurements: ProbeMeasurement[]
}): ProbeMeasurement[] {
  const clocks = experiment.circuitJson.filter(
    (s) =>
      s.type === "simulation_pcb_driver_receiver_channel" &&
      s.simulation_pcb_transient_channel_simulation_id === experiment.id &&
      s.pattern === "clock",
  )
  const clock = clocks[0]
  if (
    clocks.length !== 1 ||
    clock.type !== "simulation_pcb_driver_receiver_channel" ||
    clock.receivers.length !== 1
  )
    return measurements
  const stimuli = experiment.controls[experiment.id].stimuli
  const clockDrives = stimuli.filter((s) => s.name === clock.name)
  const ports = endpointPorts(clock.receivers[0])
  if (clockDrives.length !== ports.length) return measurements
  const drive = clockDrives[0]
  return measurements.map((measurement, i) => {
    if (!measurement.margin || !measurement.guides) return measurement
    const path = experiment.receiverPaths.find(
      (p) => p.toSourcePortId === capture.probes[i].sourcePortId,
    )
    if (!path || path.channelName === clock.name) return measurement
    const data = stimuli.find((s) => s.name === path.channelName)
    if (!data || data.bit_duration_ms !== drive.bit_duration_ms)
      return measurement
    const skew = drive.start_time_ms - data.start_time_ms
    if (Math.abs(skew / data.bit_duration_ms - 0.5) > 1e-9) return measurement
    let clockProbe = `${clock.name}_0`
    if (experiment.deck?.probes[i].simulationVoltageProbeId.startsWith("die_"))
      clockProbe += "_DIE"
    const index = measurements.findIndex((m) => m.name === clockProbe)
    const reference = measurements[index]
    const probe = experiment.deck?.probes[index]
    if (!probe || probe.signalSourceId !== ports[0]) return measurement
    let clockGuides:
      | { low: number; high: number; differential?: boolean }
      | undefined
    if (ports.length === 2) {
      if (probe.referenceSourceId !== ports[1]) return measurement
      if (reference.guides)
        clockGuides = { ...reference.guides, differential: true }
    } else {
      if (!reference?.guides || !reference.margin) return measurement
      clockGuides = reference.guides
    }
    const strobe = strobeTiming({
      clockProbe,
      times: capture.timestampsSeconds,
      clock: capture.probes[index].voltageLevels,
      clockGuides,
      data: capture.probes[i].voltageLevels,
      low: measurement.guides.low,
      high: measurement.guides.high,
      stimulus: data,
    })
    if (!strobe) return measurement
    return { ...measurement, strobe }
  })
}
