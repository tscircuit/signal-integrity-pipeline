import { cju } from "@tscircuit/circuit-json-util"
import type { IbisCorner } from "@tscircuit/ibis-to-spice"
import {
  type CircuitJson,
  type ConnectivityMap,
  endpointPorts,
  getSourcePortConnectivityMapFromCircuitJson,
  type SimulationPcbDriverReceiverChannel,
  type SourcePortId,
} from "../board"
import { type IbisSources, inspectPins } from "../buffers"
import { collectSignalRailIds, type SignalRailIds } from "../simulation"
import { indexDriverReceiverChannels } from "./index-driver-receiver-channels"
import type { SignalIndex } from "./signal-index"
import { signalTopology } from "./topology"

/** Endpoints, connectivity and timing evidence from the initial pin inspection. */
export interface SignalPins extends SignalIndex {
  endpointIds: ReadonlySet<SourcePortId>
  connectivity: ConnectivityMap
  rails: SignalRailIds
  routedTopology: ReturnType<typeof signalTopology>
  reference: SourcePortId
}

/** Inspect the endpoints and trace their signal nets, rails and primary reference. */
export function inspectSignalPins({
  circuit,
  sources,
  corner,
  driverReceiverChannels,
}: {
  circuit: CircuitJson
  corner?: IbisCorner
  sources: IbisSources
  driverReceiverChannels: SimulationPcbDriverReceiverChannel[]
}): SignalPins {
  const endpointIds = new Set(
    driverReceiverChannels.flatMap((signal) =>
      [signal.driver, ...signal.receivers].flatMap(endpointPorts),
    ),
  )
  const selectedPins = inspectPins({
    circuit,
    sources,
    corner,
    ports: endpointIds,
  })
  const connectivity = getSourcePortConnectivityMapFromCircuitJson(circuit)
  const rails = collectSignalRailIds({
    db: cju([...circuit]),
    connectivity,
    referenceSourcePortIds: [...selectedPins.values()].flatMap((pin) =>
      Object.values(pin.references),
    ),
  })
  const routedTopology = signalTopology({ circuit, rails })
  const index = indexDriverReceiverChannels({
    driverReceiverChannels,
    pins: selectedPins,
    signalConnectivity: routedTopology.connectivity,
  })
  const reference = selectedPins.get([...index.driven.keys()].sort()[0])!
    .references.pulldown
  return {
    ...index,
    endpointIds,
    connectivity,
    rails,
    routedTopology,
    reference,
  }
}
