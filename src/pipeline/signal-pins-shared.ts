import type {
  ConnectivityMap,
  SimulationPcbDriverReceiverChannel,
  SourcePortId,
} from "../board"
import type { InspectedPin } from "../buffers"

interface SignalIndexOptions {
  driverReceiverChannels: SimulationPcbDriverReceiverChannel[]
  pins: Map<SourcePortId, InspectedPin>
  signalConnectivity: ConnectivityMap
}

export type { SignalIndexOptions }
