import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { PortNames } from "./validate-signal-graph-shared"

/** Describe the component-bound ports resolved as channel endpoints. */
export function portNames(db: CircuitJsonUtilObjects): PortNames {
  const components = Object.fromEntries(
    db.source_component
      .list()
      .map((record) => [record.source_component_id, record.name]),
  )
  const names: PortNames = {}
  for (const port of db.source_port.list()) {
    if (port.source_component_id === undefined) continue
    names[port.source_port_id] =
      `${components[port.source_component_id]}.${port.name}`
  }
  return names
}
