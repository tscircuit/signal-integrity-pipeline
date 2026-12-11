import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type {
  CircuitJson,
  SimulationPcbDriverReceiverChannel,
  SimulationPcbTransientChannelSimulation,
} from "../board"
import { ibisModelOverrides } from "./ibis-model-overrides"

/** Keep the board and part models, then apply the selected simulation's endpoint choices. */
export function channelSimulationCircuit({
  db,
  channelSimulation,
  driverReceiverChannels,
}: {
  db: CircuitJsonUtilObjects
  channelSimulation: SimulationPcbTransientChannelSimulation
  driverReceiverChannels: SimulationPcbDriverReceiverChannel[]
}): CircuitJson {
  const models = ibisModelOverrides({ db, driverReceiverChannels })
  const partModelRecords = new Set<CircuitJson[number]>([
    ...db.simulation_ibis_model.list(),
    ...db.simulation_voltage_source.list(),
    ...db.simulation_spice_subcircuit.list(),
  ])
  const circuit = db
    .toArray()
    .filter(
      (record) =>
        !record.type.startsWith("simulation_") || partModelRecords.has(record),
    )
    .map((record) => models.get(record) ?? record)
  circuit.push(channelSimulation, ...driverReceiverChannels)
  return circuit
}
