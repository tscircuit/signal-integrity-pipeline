import type { WireIndex } from "./group-coupled-wires-shared"

/** Follow parent links to a coupled group's representative. */
export function findGroup({
  parents,
  wireIndex,
}: {
  parents: ReadonlyMap<WireIndex, WireIndex>
  wireIndex: WireIndex
}): WireIndex {
  let groupIndex = wireIndex
  let parentIndex = parents.get(groupIndex)
  while (parentIndex !== undefined) {
    groupIndex = parentIndex
    parentIndex = parents.get(groupIndex)
  }
  return groupIndex
}
