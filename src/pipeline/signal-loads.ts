import { cju } from "@tscircuit/circuit-json-util"
import type { CircuitJson, SourceNetId, SourcePortId } from "../board"
import type { InspectedPin } from "../buffers"
import type { Scope } from "../model"
import { loadNodes } from "./load-nodes"
import { passiveTerminals } from "./passive-terminals"
import type { NumericalSettings } from "./modeling"

/** Keep a retained load only when every modeled terminal already has an external connection. */
export function retainedPassiveComponents({
  circuit,
  copperScope,
  pins,
  retained,
  rails,
}: {
  circuit: CircuitJson
  copperScope: Scope
  pins: Map<SourcePortId, InspectedPin>
  retained: ReadonlySet<SourcePortId | SourceNetId>
  rails: ReadonlySet<SourcePortId | SourceNetId>
}): NonNullable<NumericalSettings["passiveComponents"]> {
  const db = cju([...circuit])
  const nodes = loadNodes({ db, copperScope, pins })
  return db.source_component.list().flatMap((component) => {
    const terminals = passiveTerminals({ db, component })
    if (!terminals.length) return []
    if (!terminals.some((port) => retained.has(port) && !rails.has(port)))
      return []
    if (!terminals.every((port) => nodes.has(port))) return []
    return [{ sourceComponentId: component.source_component_id }]
  })
}
