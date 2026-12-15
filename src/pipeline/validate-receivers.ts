import {
  endpointPorts,
  type SignalEndpointPortIds,
  type SimulationPcbDriverReceiverChannel,
  sourceNetMembers,
} from "../board"
import { pinCapabilities } from "../buffers"
import { fail } from "./diagnostics"
import type { SignalIndexOptions } from "./signal-pins-shared"

/** Check each receiver's shape, IBIS role and matching driver connection. */
export function validateReceivers({
  signal,
  pins,
  driverPorts,
  signalConnectivity,
}: Pick<SignalIndexOptions, "pins" | "signalConnectivity"> & {
  signal: SimulationPcbDriverReceiverChannel
  driverPorts: SignalEndpointPortIds
}): void {
  const label = `Signal "${signal.name}"`
  for (const receiver of signal.receivers) {
    if ("source_port_id" in receiver !== "source_port_id" in signal.driver) {
      fail(
        "channel_model",
        `${signal.name}: driver and receiver must use the same endpoint shape`,
        {
          subjects: [
            {
              kind: "record",
              id: signal.simulation_pcb_driver_receiver_channel_id,
            },
          ],
        },
      )
    }
    for (const [index, port] of endpointPorts(receiver).entries()) {
      const pin = pins.get(port)
      if (!pin)
        fail(
          "channel_model",
          `${label} receiver ${port} has no <simulation.ibismodel>.`,
          { subjects: [{ kind: "record", id: port }] },
        )
      if (!pinCapabilities(pin).receive) {
        fail(
          "ibis_capability_unsupported",
          `${label}: selected IBIS model "${pin.buffer.name}" does not support receiving on ${port}.`,
          { subjects: [{ kind: "record", id: port }] },
        )
      }
      const driverNet = sourceNetMembers({
        connectivity: signalConnectivity,
        memberId: driverPorts[index],
      })
      if (!driverNet.has(port)) {
        fail(
          "channel_net",
          `Receiver ${port} is not connected to the copper of signal "${signal.name}".`,
          {
            subjects: [
              { kind: "record", id: port },
              { kind: "record", id: driverPorts[index] },
            ],
          },
        )
      }
    }
  }
}
