import type {
  CircuitJson,
  SimulationPcbDriverReceiverChannel,
  SimulationPcbTransientChannelSimulation,
} from "../board"
import { fail } from "./diagnostics"
import type { ScopedSignalPins } from "./scoped-signal-pins"
import type { SignalPins } from "./signal-pins"
import { validateSignalGraph } from "./validate-signal-graph"

/** Reject extra output drivers and check the selected signal graph. */
export function validateSignalPins({
  circuit,
  signalPins,
  pins,
  driverReceiverChannels,
  channelSimulation,
}: {
  circuit: CircuitJson
  signalPins: SignalPins
  pins: ScopedSignalPins["pins"]
  driverReceiverChannels: SimulationPcbDriverReceiverChannel[]
  channelSimulation: SimulationPcbTransientChannelSimulation
}): void {
  const { topology, driven, routedTopology } = signalPins
  for (const [port, name] of topology) {
    const pin = pins.get(port)
    if (!pin || driven.has(port) || pin.buffer.type !== "output") continue
    const drivers = `Signal "${name}" has two drivers: the listed driver and ${port} (IBIS model "${pin.buffer.name}").`
    fail("channel_net", `${drivers} Exactly one pin drives a signal.`, {
      subjects: [{ kind: "record", id: port }],
    })
  }
  validateSignalGraph({
    circuit,
    topology: routedTopology,
    driverReceiverChannels,
    allowUnroutedTraces: channelSimulation.allow_unrouted_traces,
  })
}
