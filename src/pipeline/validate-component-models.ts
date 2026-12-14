import { cju } from "@tscircuit/circuit-json-util"
import {
  type CircuitJson,
  hasBuiltInPassiveModel,
  type SourceNetId,
  type SourcePortId,
} from "../board"
import type { InspectedPin } from "../buffers"
import { fail } from "./diagnostics"

/** Require a supported model for every component on the signal nets. */
export function validateComponentModels({
  circuit,
  topology,
  pins,
}: {
  circuit: CircuitJson
  topology: ReadonlyMap<SourcePortId | SourceNetId, string>
  pins: ReadonlyMap<SourcePortId, InspectedPin>
}): void {
  const db = cju([...circuit])
  for (const port of db.source_port.list()) {
    if (!topology.has(port.source_port_id) || pins.has(port.source_port_id))
      continue
    const component = db.source_component.getWhere({
      source_component_id: port.source_component_id,
    })
    if (
      component &&
      (hasBuiltInPassiveModel(component) ||
        db.simulation_spice_subcircuit.getWhere({
          source_component_id: component.source_component_id,
        }))
    )
      continue
    const label = component?.name ?? port.source_port_id
    fail(
      "channel_model",
      `${label} is on the signal and has no supported SPICE or IBIS model.`,
      { subjects: [{ kind: "record", id: port.source_port_id }] },
    )
  }
}
