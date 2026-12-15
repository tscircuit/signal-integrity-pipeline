import type { DriverPattern } from "../board"
import { isQuiet } from "../board"
import { edgeDurationSeconds } from "../buffers"
import { planAggressors } from "./aggressors"
import { channelSimulationDurationSeconds } from "./channel-simulation-duration-seconds"
import { prepareTraceContacts } from "./channel-traces"
import { MILLISECONDS_PER_SECOND } from "./milliseconds-per-second"
import type { PreparedChannelSimulation } from "./prepared-channel-simulation"
import { scopeSignalPins } from "./scope-signal-pins"
import { selectChannelSimulation } from "./select-channel-simulation"
import { inspectSignalPins } from "./signal-pins"
import { prepareSignalSettings } from "./signal-settings"
import { signalStepSeconds } from "./signal-step-seconds"
import type { ChannelSimulationOptions } from "./signals-shared"
import { resolutions } from "./transient-channel-simulation-plan-shared"
import { validateComponentModels } from "./validate-component-models"
import { validateSignalPins } from "./validate-signal-pins"
import { withPreparedChannelControls } from "./with-prepared-channel-controls"
import { withUsedIbisModels } from "./with-used-ibis-models"

export { listChannelSimulations } from "./channel-simulation-declarations"

export { probeEndpoints } from "./probe-endpoints"

export { signalBits } from "./signal-bits"

/** Prepare one channel simulation from its declarations through controls and probes. */
export function prepareChannelSimulation(
  options: ChannelSimulationOptions,
): PreparedChannelSimulation {
  const { sources, channelSimulation, captureDrivers, disabledAggressorPorts } =
    options
  const nearbyGapMm =
    channelSimulation.nearby_copper_inclusion_distance ?? options.nearbyGapMm
  const ibisCorner = channelSimulation.ibis_corner ?? "typical"
  const { circuit, ...selection } = selectChannelSimulation(options)
  const inspection = {
    ...selection,
    circuit,
    sources,
    nearbyGapMm,
    corner: ibisCorner,
  }
  const signalPins = inspectSignalPins(inspection)
  const scopedPins = scopeSignalPins({ ...inspection, signalPins })
  const scoped = { ...selection, ...scopedPins, circuit, signalPins }
  validateSignalPins(scoped)
  const aggressors = planAggressors({
    ...scoped,
    driven: signalPins.driven,
    disabledPorts: disabledAggressorPorts,
  })
  const patterns: DriverPattern[] = [...selection.driverReceiverChannels]
  const edgeTimesSeconds = [...signalPins.edgeTimesSeconds]
  for (const [port, signal] of aggressors) {
    if (signal === null || isQuiet(signal)) continue
    patterns.push(signal)
    edgeTimesSeconds.push(edgeDurationSeconds(scoped.pins.get(port)!))
  }
  const durationSeconds = channelSimulationDurationSeconds({
    channelSimulation: selection.channelSimulation,
    patterns,
  })
  validateComponentModels({ ...scoped, topology: signalPins.topology })
  const traceContacts = prepareTraceContacts(scoped)
  const pruned = withUsedIbisModels(scoped)
  const supplied = prepareSignalSettings({
    ibisCorner,
    pruned,
    signalPins,
    scopedPins,
    traceContacts,
  })
  // SPICE PULSE durations span the full linear transition. IBIS uses 10–90%.
  const edgeFraction = 0.8
  for (const source of supplied.circuit) {
    if (
      source.type !== "simulation_voltage_source" ||
      source.is_dc_source ||
      source.wave_shape !== "square"
    )
      continue
    for (const time of [source.rise_time, source.fall_time]) {
      if (time !== undefined && time > 0)
        edgeTimesSeconds.push((time * edgeFraction) / MILLISECONDS_PER_SECOND)
    }
  }
  const fastestEdgeSeconds = Math.min(...edgeTimesSeconds)
  const resolution = options.resolution ?? resolutions.standard
  const stepSeconds = signalStepSeconds({
    refinement: resolution.refinement,
    patterns,
    durationSeconds,
    fastestEdgeSeconds,
  })
  return withPreparedChannelControls({
    ...selection,
    stepSeconds,
    spiceOptions: resolution.spiceOptions,
    fastestEdgeSeconds,
    ...supplied,
    durationSeconds,
    aggressors,
    captureDrivers,
    pins: pruned.pins,
    driven: signalPins.driven,
  })
}
