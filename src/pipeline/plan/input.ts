import {
  type SimulationPcbTransientChannelSimulation,
  type SimulationPcbTransientChannelSimulationId,
  validateCircuitRecords,
} from "../../board"
import { validateIbisSwitchingCoefficientTolerance } from "../../buffers"
import { safeId } from "../../kernel"
import type { Board } from "../../model"
import { fail } from "../diagnostics"
import { listChannelSimulations } from "../signals"
import { validateNearbyGapMm } from "../validate-nearby-gap-mm"

/** A named simulation declaration and its validated artifact ID. */
export interface ValidatedChannelSimulation {
  channelSimulation: SimulationPcbTransientChannelSimulation
  simulationPcbTransientChannelSimulationId: SimulationPcbTransientChannelSimulationId
}

/** Validated nearby copper gap and ordered declarations after board validation. */
export interface ValidatedBoard {
  nearbyGapMm?: number
  channelSimulations: ValidatedChannelSimulation[]
}

/** Check the board and simulation settings once, including for empty boards. */
export function validatePlanningBoard({
  ibisCorner,
  materials,
  supplyImpedance,
  accuracy = "standard",
  circuitJson,
  ibisSwitchingCoefficientTolerance,
  nearbyGapMm,
}: Board): ValidatedBoard {
  if (
    accuracy !== "standard" &&
    accuracy !== "refined" &&
    (typeof accuracy !== "object" ||
      accuracy === null ||
      accuracy.mode !== "checked" ||
      !Number.isFinite(accuracy.voltageV) ||
      accuracy.voltageV < 0 ||
      !Number.isFinite(accuracy.timeSeconds) ||
      accuracy.timeSeconds < 0)
  )
    fail(
      "simulation_scope",
      "Use standard, refined or { mode: checked, voltageV, timeSeconds } with finite nonnegative limits",
      {
        subjects: [{ kind: "option", id: "accuracy" }],
      },
    )
  if (!["typical", "minimum", "maximum"].includes(ibisCorner))
    fail("simulation_scope", "ibisCorner must be typical, minimum or maximum", {
      subjects: [{ kind: "option", id: "ibisCorner" }],
    })
  if (
    supplyImpedance !== "ideal" &&
    (!supplyImpedance ||
      !Number.isFinite(supplyImpedance.resistanceOhms) ||
      supplyImpedance.resistanceOhms < 0 ||
      !Number.isFinite(supplyImpedance.inductanceH) ||
      supplyImpedance.inductanceH < 0)
  )
    fail(
      "supply_reference",
      'Declare supplyImpedance as "ideal" or provide nonnegative resistanceOhms and inductanceH',
      { subjects: [{ kind: "option", id: "supplyImpedance" }] },
    )
  for (const key of [
    "copperConductivitySm",
    "copperRoughnessRmsUm",
    "permittivityFrequencyHz",
    "laminateLossTangent",
    "maskRelativePermittivity",
    "maskLossTangent",
  ] as const) {
    const value = materials?.[key]
    if (
      !Number.isFinite(value) ||
      value < 0 ||
      ((key === "permittivityFrequencyHz" || key === "copperConductivitySm") &&
        value === 0) ||
      (key === "maskRelativePermittivity" && value < 1)
    )
      fail("stackup", "Missing or invalid materials." + key, {
        subjects: [{ kind: "option", id: "materials." + key }],
      })
  }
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
