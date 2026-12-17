import type { Board } from "../model"
import { fail } from "./diagnostics"
import type { CircuitJson } from "./schema"
import { simulationStackup } from "./simulation-stackup"

/** Return PCB inputs only when the file declares a routed simulation. */
export function pcbSimulationInput(
  circuitJson: CircuitJson,
): Pick<Board, "circuitJson"> | undefined {
  if (!Array.isArray(circuitJson))
    fail("circuit_schema", "Expected a Circuit JSON record array")
  if (
    !circuitJson.some(
      (record) =>
        record?.type === "simulation_pcb_transient_channel_simulation",
    )
  )
    return undefined
  simulationStackup(circuitJson)
  return { circuitJson }
}
