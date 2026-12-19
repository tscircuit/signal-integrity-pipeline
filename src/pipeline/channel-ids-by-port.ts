import {
  endpointPorts,
  type SimulationPcbDriverReceiverChannel,
  type SourcePortId,
} from "../board"
import type { Experiment } from "../model"

/** The driver-receiver channel each driver or receiver port belongs to, including both legs of a differential endpoint. */
export type ChannelIdsByPort = Map<
  SourcePortId,
  SimulationPcbDriverReceiverChannel["simulation_pcb_driver_receiver_channel_id"]
>

/** Index the experiment's driver-receiver channel records by their endpoint ports. */
export function channelIdsByPort({
  circuitJson,
}: {
  circuitJson: Experiment["circuitJson"]
}): ChannelIdsByPort {
  const channelIds: ChannelIdsByPort = new Map()
  for (const record of circuitJson) {
    if (record.type !== "simulation_pcb_driver_receiver_channel") continue
    for (const endpoint of [record.driver, ...record.receivers]) {
      for (const port of endpointPorts(endpoint))
        channelIds.set(port, record.simulation_pcb_driver_receiver_channel_id)
    }
  }
  return channelIds
}
