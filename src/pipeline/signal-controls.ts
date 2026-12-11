import { cju } from "@tscircuit/circuit-json-util"
import {
  type CircuitJson,
  endpointPorts,
  type SimulationExperiment,
  type SimulationPcbDriverReceiverChannel,
  type SimulationPcbTransientChannelSimulation,
  type SimulationPcbTransientChannelSimulationId,
  type SourcePortId,
} from "../board"
import type { InspectedPin } from "../buffers"
import type { Control } from "../model"
import type { Aggressors } from "./aggressors"
import { driverStimulus } from "./driver-stimulus"
import { MILLISECONDS_PER_SECOND } from "./milliseconds-per-second"
import { probeEndpoints } from "./probe-endpoints"
import { signalBits } from "./signal-bits"

/** Solver error tolerances for the routed transient (relative, current in amps, voltage in volts). */
const SPICE_OPTIONS: NonNullable<SimulationExperiment["spice_options"]> = {
  reltol: 1e-5,
  abstol: 1e-12,
  vntol: 1e-8,
}

/** Circuit, inspected pins and timing used to lower a channel experiment. */
export interface ChannelSimulationControlOptions {
  circuit: CircuitJson
  simulationPcbTransientChannelSimulationId: SimulationPcbTransientChannelSimulationId
  channelSimulation: SimulationPcbTransientChannelSimulation
  driverReceiverChannels: SimulationPcbDriverReceiverChannel[]
  pins: Map<SourcePortId, InspectedPin>
  driven: Map<SourcePortId, SimulationPcbDriverReceiverChannel>
  aggressors: Aggressors
  durationSeconds: number
  stepSeconds: number
  captureDrivers?: boolean
}

/** Circuit with the lowered experiment and probes, plus their pin states and stimuli. */
interface ChannelSimulationControls {
  circuit: CircuitJson
  controls: Control
}

/** Lower pin states, stimuli, an experiment and its probes for one channel simulation. */
export function withChannelSimulationControls({
  circuit,
  simulationPcbTransientChannelSimulationId,
  channelSimulation,
  driverReceiverChannels,
  pins,
  driven,
  aggressors,
  durationSeconds,
  stepSeconds,
  captureDrivers,
}: ChannelSimulationControlOptions): ChannelSimulationControls {
  const states: Control["states"][number][] = []
  const stimuli: Control["stimuli"][number][] = []
  const db = cju([...circuit])
  const scope = db.pcb_board.getWhere({})?.subcircuit_id
  const records: CircuitJson[number][] = []
  records.push({
    type: "simulation_experiment",
    simulation_experiment_id: simulationPcbTransientChannelSimulationId,
    name: channelSimulation.name ?? simulationPcbTransientChannelSimulationId,
    experiment_type: "spice_transient_analysis",
    spice_engine: "pcb_spice",
    spice_options: { ...SPICE_OPTIONS },
    end_time_ms: durationSeconds * MILLISECONDS_PER_SECOND,
    start_time_ms: 0,
    time_per_step: stepSeconds * MILLISECONDS_PER_SECOND,
    subcircuit_id: scope,
  })
  for (const pin of pins.values()) {
    const signal = driven.get(pin.port)
    const aggressor = aggressors.get(pin.port)
    const state: Control["states"][number] = {
      source_port_id: pin.port,
      is_output: signal !== undefined || aggressor !== undefined,
    }
    if (signal) state.is_output_enabled = !signal.driver_disabled
    else if (aggressor !== undefined)
      state.is_output_enabled = aggressor !== null
    states.push(state)
    if (!aggressor) continue
    stimuli.push(
      driverStimulus({
        name: pin.port,
        signal: aggressor,
        port: pin.port,
        bits: signalBits({ signal: aggressor, durationSeconds }),
        inverted: pin.buffer.polarity === "inverting",
      }),
    )
  }
  for (const signal of driverReceiverChannels) {
    const bits = signalBits({ signal, durationSeconds })
    if (signal.driver_disabled) continue
    for (const [index, port] of endpointPorts(signal.driver).entries()) {
      const pin = pins.get(port)!
      const inverted = Boolean(index) !== (pin.buffer.polarity === "inverting")
      stimuli.push(
        driverStimulus({ name: signal.name, signal, port, bits, inverted }),
      )
    }
  }
  for (const signal of driverReceiverChannels) {
    const endpoints = captureDrivers
      ? [...signal.receivers, signal.driver]
      : probeEndpoints(signal)
    for (const [index, endpoint] of endpoints.entries()) {
      const ports = endpointPorts(endpoint)
      let ref = ports[1]
      if (!("p_source_port_id" in endpoint))
        ref = pins.get(ports[0])!.references.pulldown
      records.push({
        type: "simulation_voltage_probe",
        simulation_voltage_probe_id: `${signal.simulation_pcb_driver_receiver_channel_id}_${index}`,
        name: `${signal.name}_${index}`,
        signal_input_source_port_id: ports[0],
        reference_input_source_port_id: ref,
        subcircuit_id: scope,
      })
    }
  }
  return { circuit: [...circuit, ...records], controls: { states, stimuli } }
}
