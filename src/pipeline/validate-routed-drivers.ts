import type {
  SimulationPcbDriverReceiverChannel,
  SimulationPcbTransientChannelSimulation,
} from "../board"
import { endpointPorts } from "../board"
import type { Contact } from "../model"
import { fail } from "./diagnostics"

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
      fail(
        "channel_net",
        `Signal "${signal.name}" is not routed from ${port}.`,
        { subjects: [{ kind: "record", id: port }] },
      )
    }
  }
  if (!traceContacts.length)
    fail(
      "channel_net",
      "At least one routed conductor is required for routed extraction",
    )
}
