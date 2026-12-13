import type { IbisCorner } from "@tscircuit/ibis-to-spice"
import type { CircuitJson } from "../board"

/** Set one IBIS corner on every channel simulation, leaving other records unchanged. */
export function withIbisCorner({
  circuitJson,
  ibisCorner,
}: {
  circuitJson: CircuitJson
  ibisCorner: IbisCorner
}): CircuitJson {
  return circuitJson.map((record) => {
    if (record.type !== "simulation_pcb_transient_channel_simulation")
      return record
    return { ...record, ibis_corner: ibisCorner }
  })
}
