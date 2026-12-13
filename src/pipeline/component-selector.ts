import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { SourcePortId } from "../board"

/** The component that owns a port, as a selector such as `.U1`. */
export function componentSelector({
  db,
  port,
}: {
  db: CircuitJsonUtilObjects
  port: SourcePortId
}): string {
  const record = db.source_port.get(port)
  const component = db.source_component.get(record?.source_component_id ?? "")
  if (!component) return "a component"
  return `.${component.name}`
}
