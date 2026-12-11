import type { SourcePortId } from "../board"
import type { Experiment } from "../model"

/** Every physical port was allocated by the channel netlist. */
export function routedNode({
  nodeMap,
  id,
}: {
  nodeMap: NonNullable<Experiment["netlist"]>["nodeMap"]
  id: SourcePortId
}): string {
  const node = nodeMap[id]
  if (node === undefined)
    throw new Error(`Unknown routed electrical port ${id}`)
  return node
}
