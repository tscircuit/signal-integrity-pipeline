import type { SimulationPcbDriverReceiverChannel, SourcePortId } from "../board"
import { type InspectedPin, pinCapabilities } from "../buffers"
import type { SignalIndexOptions } from "./signal-pins-shared"

/** Check the IBIS model and drive mode for one listed driver port. */
export function validatedDriverPin({
  pins,
  port,
  signal,
}: {
  pins: SignalIndexOptions["pins"]
  port: SourcePortId
  signal: SimulationPcbDriverReceiverChannel
}): InspectedPin {
  const label = `Signal "${signal.name}"`
  const pin = pins.get(port)
  if (!pin)
    throw new Error(`${label} driver ${port} has no <simulation.ibismodel>.`)
  const capabilities = pinCapabilities(pin)
  if (!capabilities.drive) {
    throw new Error(
      `${label}: selected IBIS model "${pin.buffer.name}" does not support driving on ${port}.`,
    )
  }
  if (signal.driver_disabled && !capabilities.disable) {
    throw new Error(
      `${label}: ${port} model ${pin.buffer.name} has no disabled state; use pattern="0" or "1".`,
    )
  }
  return pin
}
