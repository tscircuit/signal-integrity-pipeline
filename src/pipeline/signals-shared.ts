import type { IbisCorner } from "@tscircuit/ibis-to-spice"
import type {
  CircuitJson,
  SimulationPcbDriverReceiverChannel,
  SimulationPcbTransientChannelSimulation,
  SimulationPcbTransientChannelSimulationId,
  SourcePortId,
} from "../board"
import type { IbisSources } from "../buffers"
import type { Resolution } from "./transient-channel-simulation-plan-shared"

/** One channel simulation's validated records. */
interface ChannelSelection {
  channelSimulation: SimulationPcbTransientChannelSimulation
  simulationPcbTransientChannelSimulationId: SimulationPcbTransientChannelSimulationId
  driverReceiverChannels: SimulationPcbDriverReceiverChannel[]
  circuit: CircuitJson
}

/** A board and one validated simulation declaration with its model sources and radius. */
interface ChannelSimulationOptions {
  ibisCorner?: IbisCorner
  resolution?: Resolution
  boardCircuitJson: CircuitJson
  channelSimulation: SimulationPcbTransientChannelSimulation
  simulationPcbTransientChannelSimulationId: SimulationPcbTransientChannelSimulationId
  sources: IbisSources
  nearbyGapMm?: number
  captureDrivers?: boolean
  disabledAggressorPorts?: readonly SourcePortId[]
}

export type { ChannelSelection, ChannelSimulationOptions }
