import type { ConnectivityMap } from "../connectivity"
import type { SourceNetId, SourcePortId } from "../ids"
import type { CircuitJson } from "../schema"

/** Channel, AC ground and supply source port and net IDs, with the proximity distance. */
export interface CopperScopeOptions {
  circuit: CircuitJson
  connectivity: ConnectivityMap
  channelSourceIds: ReadonlySet<SourcePortId | SourceNetId>
  referenceSourceIds: ReadonlySet<SourcePortId | SourceNetId>
  railSourceIds: ReadonlySet<SourcePortId | SourceNetId>
  distanceMm?: number
}
