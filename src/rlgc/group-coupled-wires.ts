import type { TraceWire, WireSection } from "../board"
import { findGroup } from "./find-group"
import type { WireIndex } from "./group-coupled-wires-shared"
import type { PairCoupling } from "./pair-coupling"

/** Group transitively coupled wires in their original order. */
export function groupCoupledWires({
  wireSection,
  pairCouplings,
}: {
  wireSection: WireSection
  pairCouplings: readonly PairCoupling[]
}): WireSection[] {
  const parents = new Map<WireIndex, WireIndex>()
  for (const { wireIndices, isCoupled } of pairCouplings) {
    if (!isCoupled) continue
    const firstGroup = findGroup({ parents, wireIndex: wireIndices[0] })
    const secondGroup = findGroup({ parents, wireIndex: wireIndices[1] })
    if (firstGroup !== secondGroup) parents.set(secondGroup, firstGroup)
  }
  const groups = new Map<WireIndex, TraceWire[]>()
  for (const wire of wireSection.wires) {
    const groupIndex = findGroup({ parents, wireIndex: wire.wireIndex })
    const wires = groups.get(groupIndex)
    if (wires) wires.push(wire)
    else groups.set(groupIndex, [wire])
  }
  return Array.from(groups.values(), (wires) => ({ ...wireSection, wires }))
}
