import type { NumericalSettings } from "./modeling"
import type { PreparedChannelSimulation } from "./prepared-channel-simulation"
import {
  type ChannelSimulationControlOptions,
  withChannelSimulationControls,
} from "./signal-controls"

/** Lower controls and assemble the prepared simulation. */
export function withPreparedChannelControls({
  settings,
  warnings,
  fastestEdgeSeconds,
  ...options
}: ChannelSimulationControlOptions & {
  settings: NumericalSettings
  warnings: string[]
  fastestEdgeSeconds: number
}): PreparedChannelSimulation {
  const { circuit, controls } = withChannelSimulationControls(options)
  const {
    channelSimulation,
    driverReceiverChannels,
    durationSeconds,
    pins,
    simulationPcbTransientChannelSimulationId,
  } = options
  const prepared: PreparedChannelSimulation = {
    channelSimulation,
    driverReceiverChannels,
    circuit,
    controls: { [simulationPcbTransientChannelSimulationId]: controls },
    pins,
    settings,
    durationSeconds,
    fastestEdgeSeconds,
  }
  if (warnings.length) prepared.warnings = warnings
  return prepared
}
