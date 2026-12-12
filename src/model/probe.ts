import type {
  SimulationVoltageProbe,
  SourceNet,
  SourcePort,
} from "circuit-json"

/** A saved SPICE voltage between two source nodes, indexed by its capture column. */
export interface Probe {
  readonly simulationVoltageProbeId: SimulationVoltageProbe["simulation_voltage_probe_id"]
  readonly name: string
  readonly dieRailPort?: SourcePort["source_port_id"]
  readonly column: number
  readonly signalSourceId:
    | SourcePort["source_port_id"]
    | SourceNet["source_net_id"]
  readonly referenceSourceId:
    | SourcePort["source_port_id"]
    | SourceNet["source_net_id"]
    | null
  readonly signalNode: string
  readonly referenceNode: string
}
