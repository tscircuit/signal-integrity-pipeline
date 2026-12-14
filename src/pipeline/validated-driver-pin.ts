import type { SimulationPcbDriverReceiverChannel, SourcePortId } from "../board"
import { type InspectedPin, pinCapabilities } from "../buffers"
import { fail } from "./diagnostics"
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
    fail(
      "channel_model",
      `${label} driver ${port} has no <simulation.ibismodel>.`,
      { subjects: [{ kind: "record", id: port }] },
    )
  const capabilities = pinCapabilities(pin)
  if (!capabilities.drive) {
    fail(
      "ibis_capability_unsupported",
      `${label}: selected IBIS model "${pin.buffer.name}" does not support driving on ${port}.`,
      { subjects: [{ kind: "record", id: port }] },
    )
  }
  if (signal.driver_disabled && !capabilities.disable) {
    fail(
      "ibis_state",
      `${label}: ${port} model ${pin.buffer.name} has no disabled state; use pattern="0" or "1".`,
      { subjects: [{ kind: "record", id: port }] },
    )
  }
  return pin
}
