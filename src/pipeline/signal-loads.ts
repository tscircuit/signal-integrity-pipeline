import { cju } from "@tscircuit/circuit-json-util"
import {
  type CircuitJson,
  hasBuiltInPassiveModel,
  type SourceNetId,
  type SourcePortId,
} from "../board"
import type { InspectedPin } from "../buffers"
import type { Scope } from "../model"
import { loadNodes } from "./load-nodes"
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
    const sourceComponentId = component.source_component_id
    const model = db.simulation_spice_subcircuit.getWhere({
      source_component_id: sourceComponentId,
    })
    if (!model && !hasBuiltInPassiveModel(component)) return []
    let terminals = db.source_port
      .list({ source_component_id: sourceComponentId })
      .map((port) => port.source_port_id)
    if (model) terminals = Object.values(model.spice_pin_to_source_port_map)
    if (!terminals.some((port) => retained.has(port) && !rails.has(port)))
      return []
    if (!terminals.every((port) => nodes.has(port))) return []
    return [{ sourceComponentId }]
  })
}
