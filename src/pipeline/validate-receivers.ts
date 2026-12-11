import {
  endpointPorts,
  type SignalEndpointPortIds,
  type SimulationPcbDriverReceiverChannel,
  sourceNetMembers,
} from "../board"
import { pinCapabilities } from "../buffers"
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
      throw new Error(
        `${signal.name}: driver and receiver must use the same endpoint shape`,
      )
    }
    for (const [index, port] of endpointPorts(receiver).entries()) {
      const pin = pins.get(port)
      if (!pin)
        throw new Error(
          `${label} receiver ${port} has no <simulation.ibismodel>.`,
        )
      if (!pinCapabilities(pin).receive) {
        throw new Error(
          `${label}: selected IBIS model "${pin.buffer.name}" does not support receiving on ${port}.`,
        )
      }
      const driverNet = sourceNetMembers({
        connectivity: signalConnectivity,
        memberId: driverPorts[index],
      })
      if (!driverNet.has(port)) {
        throw new Error(
          `Receiver ${port} is not connected to the copper of signal "${signal.name}".`,
        )
      }
    }
  }
}
