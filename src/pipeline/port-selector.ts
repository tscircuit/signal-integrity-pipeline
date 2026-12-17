import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { SourcePortId } from "../board"
import { componentSelector } from "./component-selector"
import { fail } from "./diagnostics"

/** A port as a selector such as `.U1 > .VDD`. */
export function portSelector({
  db,
  port,
}: {
  db: CircuitJsonUtilObjects
  port: SourcePortId
}): string {
  const record = db.source_port.get(port)
  if (!record)
    fail("supply_reference", `${port}: the port is not in the circuit.`, {
      subjects: [{ kind: "record", id: port }],
    })
  return `${componentSelector({ db, port })} > .${record.name}`
}
