import { fail } from "./diagnostics"
import type { ChannelSelection } from "./signals-shared"

/** Require at least one channel with distinct names and record IDs. */
export function validateChannelNames({
  channelSimulation,
  driverReceiverChannels,
  simulationPcbTransientChannelSimulationId,
}: Pick<
  ChannelSelection,
  | "channelSimulation"
  | "driverReceiverChannels"
  | "simulationPcbTransientChannelSimulationId"
>): void {
  const signalNames = new Set(
    driverReceiverChannels.map((signal) => signal.name),
  )
  const simulationPcbDriverReceiverChannelIds = new Set(
    driverReceiverChannels.map(
      (signal) => signal.simulation_pcb_driver_receiver_channel_id,
    ),
  )
  if (
    !driverReceiverChannels.length ||
    signalNames.size !== driverReceiverChannels.length ||
    simulationPcbDriverReceiverChannelIds.size !== driverReceiverChannels.length
  ) {
    fail(
      "simulation_id",
      `${channelSimulation.name || simulationPcbTransientChannelSimulationId}: require distinct named signals`,
      {
        subjects: [
          { kind: "record", id: simulationPcbTransientChannelSimulationId },
        ],
      },
    )
  }
}
