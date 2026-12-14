import type {
  CircuitJson,
  SimulationPcbTransientChannelSimulationId,
} from "../board"
import type { IbisSources } from "../buffers"
import { safeId } from "../kernel"
import { listChannelSimulations } from "./channel-simulation-declarations"
import { fail } from "./diagnostics"
import type { PreparedChannelSimulation } from "./prepared-channel-simulation"
import { prepareChannelSimulation } from "./signals"
import { validateNearbyGapMm } from "./validate-nearby-gap-mm"

/** Validate one channel simulation and lower its test intent to the private routed declarations. */
export function prepareChannelSimulationById({
  circuit,
  ibisCorner,
  sources,
  simulationPcbTransientChannelSimulationId,
  distanceMm,
}: {
  ibisCorner: import("../model").Modeling["ibisCorner"]
  circuit: CircuitJson
  sources: IbisSources
  simulationPcbTransientChannelSimulationId: SimulationPcbTransientChannelSimulationId
  distanceMm?: number
}): PreparedChannelSimulation {
  const nearbyGapMm = validateNearbyGapMm(distanceMm)
  const channelSimulations = listChannelSimulations(circuit)
  const matches = channelSimulations.filter(
    (channelSimulation) =>
      channelSimulation.simulation_pcb_transient_channel_simulation_id ===
      simulationPcbTransientChannelSimulationId,
  )
  if (matches.length !== 1)
    fail(
      "simulation_reference",
      `Expected exactly one transient channel simulation ${simulationPcbTransientChannelSimulationId}`,
      {
        subjects: [
          { kind: "record", id: simulationPcbTransientChannelSimulationId },
        ],
      },
    )
  return prepareChannelSimulation({
    ibisCorner,
    boardCircuitJson: circuit,
    channelSimulation: matches[0],
    simulationPcbTransientChannelSimulationId: safeId(
      simulationPcbTransientChannelSimulationId,
    ),
    sources,
    nearbyGapMm,
  })
}
