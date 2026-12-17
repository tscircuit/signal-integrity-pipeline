import type { IbisCorner } from "@tscircuit/ibis-to-spice"
import type { CircuitJson } from "../board"
import { fail } from "./diagnostics"

/**
 * Set one IBIS corner on every channel simulation, leaving other records
 * unchanged. A sweep owns the corner, so a simulation that already declares
 * one is rejected rather than overwritten.
 */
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
    if (record.ibis_corner !== undefined)
      fail(
        "simulation_scope",
        `${record.simulation_pcb_transient_channel_simulation_id}: the corner sweep sets ibisCorner; remove the declared ${record.ibis_corner} corner.`,
        {
          subjects: [
            {
              kind: "record",
              id: record.simulation_pcb_transient_channel_simulation_id,
            },
          ],
        },
      )
    return { ...record, ibis_corner: ibisCorner }
  })
}
