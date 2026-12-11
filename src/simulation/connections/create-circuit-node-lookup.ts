import { fail } from "../diagnostics"
import type { IdealConnectivity } from "../ideal-connectivity"
import type { CircuitNodes, SpiceNodeName } from "../types"
import type { SourceContactId } from "./source-contact-id"

/** Create a source ID lookup over the resolved SPICE node names. */
export function createCircuitNodeLookup({
  spiceNodeNamesBySourceContactId,
  splitNets,
}: {
  spiceNodeNamesBySourceContactId: CircuitNodes["mapping"]
  splitNets: IdealConnectivity["splitNets"]
}): CircuitNodes["node"] {
  /** Resolve one physical source port or named net. */
  return function node(sourceContactId: SourceContactId): SpiceNodeName {
    if (splitNets.has(sourceContactId))
      fail(
        "channel_net",
        `${sourceContactId}: extracted channel spans distinct endpoint nodes; select a physical port instead of the net`,
      )
    if (!Object.hasOwn(spiceNodeNamesBySourceContactId, sourceContactId))
      fail("simulation_reference", `Unknown source port/net ${sourceContactId}`)
    return spiceNodeNamesBySourceContactId[sourceContactId]
  }
}
