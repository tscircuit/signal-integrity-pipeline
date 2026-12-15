import { cju } from "@tscircuit/circuit-json-util"
import type {
  CircuitJson,
  SimulationPcbTransientChannelSimulation,
} from "../board"
import { fail } from "./diagnostics"

/** Validate the shared channel simulation namespace before any independent channel simulation work. */
export function listChannelSimulations(
  circuitJson: CircuitJson,
): SimulationPcbTransientChannelSimulation[] {
  const db = cju([...circuitJson])
  const channelSimulations =
    db.simulation_pcb_transient_channel_simulation.list()
  if (
    channelSimulations.length > 1 &&
    channelSimulations.some((channelSimulation) => !channelSimulation.name)
  ) {
    const element = "<simulation.pcbtransientchannelsimulation>"
    fail(
      "simulation_id",
      `This board has ${channelSimulations.length} ${element} declarations; give each a name.`,
    )
  }
  for (const simulation of channelSimulations) {
    if ("workbench_scope_distance_mm" in simulation)
      fail(
        "simulation_scope",
        "Choose the intended copper distance in mm, store it in nearby_copper_inclusion_distance and remove workbench_scope_distance_mm.",
        {
          subjects: [
            {
              kind: "record",
              id: simulation.simulation_pcb_transient_channel_simulation_id,
            },
          ],
        },
      )
  }
  const simulationPcbTransientChannelSimulationIds = new Set(
    channelSimulations.map(
      (channelSimulation) =>
        channelSimulation.simulation_pcb_transient_channel_simulation_id,
    ),
  )
  if (
    simulationPcbTransientChannelSimulationIds.size !==
    channelSimulations.length
  )
    fail(
      "simulation_id",
      "Duplicate simulation_pcb_transient_channel_simulation identifier",
    )
  for (const signal of db.simulation_pcb_driver_receiver_channel.list()) {
    if (
      simulationPcbTransientChannelSimulationIds.has(
        signal.simulation_pcb_transient_channel_simulation_id,
      )
    )
      continue
    fail(
      "simulation_reference",
      `${signal.name}: unknown transient channel simulation`,
      {
        subjects: [
          {
            kind: "record",
            id: signal.simulation_pcb_driver_receiver_channel_id,
          },
        ],
      },
    )
  }
  return channelSimulations
}
