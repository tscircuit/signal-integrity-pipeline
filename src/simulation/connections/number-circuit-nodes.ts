import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { SourcePortId } from "../../board"
import type { CircuitNodes } from "../types"
import { createCircuitNodeLookup } from "./create-circuit-node-lookup"
import { getIdealGroupId } from "./get-ideal-group-id"
import type { ReceiverGraphs } from "./receiver-graphs"

/** Number one SPICE node per ideal group in source port order. */
/** @internal */
export function numberCircuitNodes({
  db,
  graphs,
  groundSourcePortId,
}: {
  db: CircuitJsonUtilObjects
  graphs: ReceiverGraphs
  groundSourcePortId: SourcePortId
}): CircuitNodes {
  const { groups, splitNets } = graphs
  const spiceNodeNamesByIdealGroupId = new Map([
    [getIdealGroupId({ groups, sourcePortId: groundSourcePortId }), "0"],
  ])
  const sourceContactIds = new Set([
    ...db.source_port.list().map((port) => port.source_port_id),
    ...db.source_net.list().map((net) => net.source_net_id),
    ...groups.keys(),
  ])
  const spiceNodeNamesBySourceContactId = Object.freeze(
    Object.fromEntries(
      [...sourceContactIds].flatMap((sourceContactId) => {
        if (splitNets.has(sourceContactId)) return []
        const idealGroupId = groups.get(sourceContactId) ?? sourceContactId
        const spiceNodeName =
          spiceNodeNamesByIdealGroupId.get(idealGroupId) ??
          `n${spiceNodeNamesByIdealGroupId.size}`
        spiceNodeNamesByIdealGroupId.set(idealGroupId, spiceNodeName)
        return [[sourceContactId, spiceNodeName]]
      }),
    ),
  )
  return {
    node: createCircuitNodeLookup({
      spiceNodeNamesBySourceContactId,
      splitNets,
    }),
    groundSourcePortId,
    mapping: spiceNodeNamesBySourceContactId,
  }
}
