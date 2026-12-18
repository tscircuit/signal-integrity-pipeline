import type { SimulationVoltageSource } from "circuit-json"
import type { ConnectivityMap } from "circuit-json-to-connectivity-map"
import type { CircuitJson, SourceNetId, SourcePortId } from "../board"
import type { InspectedPin } from "../buffers"

interface ChannelSimulationSupplyOptions {
  circuit: CircuitJson
  connectivity: ConnectivityMap
  pins: Map<SourcePortId, InspectedPin>
  /** Signal copper kept for extraction, including nearby rails. */
  retained: ReadonlySet<SourcePortId | SourceNetId>
  /** Supply and ground nets of the signal; a passive touching only these is not a load on it. */
  rails: ReadonlySet<SourcePortId | SourceNetId>
  reference: SourcePortId
}

/** Retained voltage sources and all their terminal nets, including the shared reference. */
interface RetainedSupplies {
  sources: Set<SimulationVoltageSource>
  sourceNets: Set<SourceNetId>
}

export type { ChannelSimulationSupplyOptions, RetainedSupplies }
