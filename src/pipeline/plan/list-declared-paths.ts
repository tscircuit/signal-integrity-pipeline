import {
  endpointPorts,
  type SimulationPcbDriverReceiverChannel,
} from "../../board"
import type { PlanPath } from "./visual"

/** Resolve one path for each declared receiver leg, even if it never reached binding. */
export function listDeclaredPaths(
  channels: readonly SimulationPcbDriverReceiverChannel[],
): PlanPath[] {
  return channels.flatMap(
    ({
      name,
      driver,
      receivers,
      simulation_pcb_driver_receiver_channel_id,
    }) => {
      const drivers = endpointPorts(driver)
      return receivers.flatMap((receiver) =>
        endpointPorts(receiver).map((toSourcePortId, leg) => {
          let legLabel = name
          if (drivers.length > 1) legLabel += ["+", "−"][leg]
          return {
            channelName: name,
            simulationPcbDriverReceiverChannelId:
              simulation_pcb_driver_receiver_channel_id,
            legLabel,
            fromSourcePortId: drivers[leg],
            toSourcePortId,
          }
        }),
      )
    },
  )
}
