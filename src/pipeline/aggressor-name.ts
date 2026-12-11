import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { InspectedPin } from "../buffers"

/** Identify the pin in diagnostics by the circuit's component and port names. */
export function aggressorName({
  db,
  pin,
}: {
  db: CircuitJsonUtilObjects
  pin: InspectedPin
}): string {
  const component = db.source_component.get(pin.model.source_component_id)
  const port = db.source_port.get(pin.port)
  return `${component?.name ?? "unnamed component"}.${port?.name ?? pin.pin}`
}
