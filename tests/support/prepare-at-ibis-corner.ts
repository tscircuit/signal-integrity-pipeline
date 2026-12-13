import type { IbisCorner } from "@tscircuit/ibis-to-spice"
import type { CircuitJson } from "../../src/board"
import type { IbisSources } from "../../src/buffers"
import { safeId } from "../../src/kernel"
import { listChannelSimulations } from "../../src/pipeline/channel-simulation-declarations"
import type { PreparedChannelSimulation } from "../../src/pipeline/prepared-channel-simulation"
import { prepareChannelSimulation } from "../../src/pipeline/signals"

/** Prepare a board's only channel simulation at one IBIS corner. */
export function prepareAtIbisCorner({
  circuit,
  sources,
  ibisCorner,
}: {
  circuit: CircuitJson
  sources: IbisSources
  ibisCorner: IbisCorner
}): PreparedChannelSimulation {
  const [channelSimulation] = listChannelSimulations(circuit)
  return prepareChannelSimulation({
    boardCircuitJson: circuit,
    channelSimulation,
    simulationPcbTransientChannelSimulationId: safeId(
      channelSimulation.simulation_pcb_transient_channel_simulation_id,
    ),
    sources,
    nearbyGapMm: 1,
    ibisCorner,
  })
}
