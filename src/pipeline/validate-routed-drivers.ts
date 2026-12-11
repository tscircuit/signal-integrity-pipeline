import type {
  SimulationPcbDriverReceiverChannel,
  SimulationPcbTransientChannelSimulation,
} from "../board"
import { endpointPorts } from "../board"
import type { Contact } from "../model"

/** Require routed traces for all drivers when unrouted traces are disallowed. */
export function validateRoutedDrivers({
  channelSimulation,
  driverReceiverChannels,
  traceContacts,
}: {
  channelSimulation: SimulationPcbTransientChannelSimulation
  driverReceiverChannels: SimulationPcbDriverReceiverChannel[]
  traceContacts: Contact[]
}): void {
  if (channelSimulation.allow_unrouted_traces) return
  for (const signal of driverReceiverChannels) {
    for (const port of endpointPorts(signal.driver)) {
      if (
        traceContacts.some(
          ({ fromSourcePortId, toSourcePortId }) =>
            fromSourcePortId === port || toSourcePortId === port,
        )
      )
        continue
      throw new Error(`Signal "${signal.name}" is not routed from ${port}.`)
    }
  }
  if (!traceContacts.length)
    throw new Error(
      "At least one routed conductor is required for routed extraction",
    )
}
