import { cju } from "@tscircuit/circuit-json-util"
import { channelSimulationCircuit } from "./signal-models"
import { compareNames } from "./signal-names"
import type {
  ChannelSelection,
  ChannelSimulationOptions,
} from "./signals-shared"
import { validateChannelNames } from "./validate-channel-names"

/** Select the simulation's channels in stable name order. */
export function selectChannelSimulation({
  boardCircuitJson,
  channelSimulation,
  simulationPcbTransientChannelSimulationId,
}: Pick<
  ChannelSimulationOptions,
  | "boardCircuitJson"
  | "channelSimulation"
  | "simulationPcbTransientChannelSimulationId"
>): ChannelSelection {
  const db = cju([...boardCircuitJson])
  const driverReceiverChannels = db.simulation_pcb_driver_receiver_channel.list(
    {
      simulation_pcb_transient_channel_simulation_id:
        simulationPcbTransientChannelSimulationId,
    },
  )
  driverReceiverChannels.sort((a, b) => compareNames({ a: a.name, b: b.name }))
  validateChannelNames({
    channelSimulation,
    driverReceiverChannels,
    simulationPcbTransientChannelSimulationId,
  })
  const circuit = channelSimulationCircuit({
    db,
    channelSimulation,
    driverReceiverChannels,
  })
  return {
    circuit,
    channelSimulation,
    simulationPcbTransientChannelSimulationId,
    driverReceiverChannels,
  }
}
