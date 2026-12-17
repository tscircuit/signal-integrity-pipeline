import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { SourcePortId } from "../board"
import { fail } from "./diagnostics"

/** The component that owns a port, as a selector such as `.U1`. */
export function componentSelector({
  db,
  port,
}: {
  db: CircuitJsonUtilObjects
  port: SourcePortId
}): string {
  const record = db.source_port.get(port)
  if (!record?.source_component_id)
    fail("supply_reference", `${port}: the port has no source component.`, {
      subjects: [{ kind: "record", id: port }],
    })
  const component = db.source_component.get(record.source_component_id)
  if (!component)
    fail("supply_reference", `${port}: the port has no source component.`, {
      subjects: [{ kind: "record", id: port }],
    })
  return `.${component.name}`
}
