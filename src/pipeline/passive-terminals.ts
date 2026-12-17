import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import { hasBuiltInPassiveModel, type SourcePortId } from "../board"

/** The ports a passive's model connects, or none for a part without a passive model. */
export function passiveTerminals({
  db,
  component,
}: {
  db: CircuitJsonUtilObjects
  component: ReturnType<
    CircuitJsonUtilObjects["source_component"]["list"]
  >[number]
}): SourcePortId[] {
  const sourceComponentId = component.source_component_id
  const model = db.simulation_spice_subcircuit.getWhere({
    source_component_id: sourceComponentId,
  })
  if (model) return Object.values(model.spice_pin_to_source_port_map)
  if (!hasBuiltInPassiveModel(component)) return []
  return db.source_port
    .list({ source_component_id: sourceComponentId })
    .map((port) => port.source_port_id)
}
