import type { Netlist } from "../../model"
import { routedNode } from "../routed-node"

/** Resolve a converter terminal: exposed terminals on the board, internal nodes in the instance. */
export function converterNode({
  netlist,
  modelIndex,
  terminal,
}: {
  netlist: Netlist
  modelIndex: number
  terminal: string
}): string {
  const id = netlist.models[modelIndex].spicePinMapping[terminal]
  if (id !== undefined) return routedNode({ nodeMap: netlist.nodeMap, id })
  if (terminal === "0") return "0"
  return `xibis${modelIndex}.${terminal.toLowerCase()}`
}
