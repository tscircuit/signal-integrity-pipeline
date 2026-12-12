import {
  type SimulationPcbTransientChannelSimulation,
  type SimulationPcbTransientChannelSimulationId,
  validateCircuitRecords,
} from "../../board"
import { validateIbisSwitchingCoefficientTolerance } from "../../buffers"
import { safeId } from "../../kernel"
import type { Board } from "../../model"
import { listChannelSimulations } from "../signals"
import { validateNearbyGapMm } from "../validate-nearby-gap-mm"

/** A named simulation declaration and its validated artifact ID. */
export interface ValidatedChannelSimulation {
  channelSimulation: SimulationPcbTransientChannelSimulation
  simulationPcbTransientChannelSimulationId: SimulationPcbTransientChannelSimulationId
}

/** Validated nearby copper gap and ordered declarations after board validation. */
export interface ValidatedBoard {
  nearbyGapMm: number
  channelSimulations: ValidatedChannelSimulation[]
}

/** Check the board and simulation settings once, including for empty boards. */
export function validatePlanningBoard({
  ibisCorner = "typical",
  accuracy = "standard",
  circuitJson,
  ibisSwitchingCoefficientTolerance,
  nearbyGapMm,
}: Board): ValidatedBoard {
  if (
    accuracy !== "standard" &&
    accuracy !== "refined" &&
    accuracy !== "checked"
  )
    throw new Error("accuracy must be standard, refined or checked")
  if (!["typical", "minimum", "maximum"].includes(ibisCorner))
    throw new Error("ibisCorner must be typical, minimum or maximum")
  validateCircuitRecords(circuitJson)
  validateIbisSwitchingCoefficientTolerance(ibisSwitchingCoefficientTolerance)
  const channelSimulations = listChannelSimulations(circuitJson).map(
    (channelSimulation) => ({
      channelSimulation,
      simulationPcbTransientChannelSimulationId: safeId(
        channelSimulation.simulation_pcb_transient_channel_simulation_id,
      ),
    }),
  )
  return {
    channelSimulations,
    nearbyGapMm: validateNearbyGapMm(nearbyGapMm),
  }
}
