import type { CircuitJson, SimulationIbisModel } from "../board"

/** Map each IBIS record that needs a copy with selected endpoint models. */
type IbisModelOverrides = Map<CircuitJson[number], SimulationIbisModel>

export type { IbisModelOverrides }
