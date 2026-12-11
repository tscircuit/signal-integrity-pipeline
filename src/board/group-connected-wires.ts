import type { WireGroup } from "./copper/group-wires-by-gap"
import {
  MIN_OVERLAP_LENGTH_MM,
  UNION_TOLERANCE_MM,
} from "./copper-geometry-union-shared"
import { findRootIndex } from "./find-root-index"

/** Partition parallel wires by physical contact. */
export function groupConnectedWires(wires: WireGroup): Iterable<WireGroup> {
  const parents = wires.map((_, index) => index)
  for (const [index, wire] of wires.entries()) {
    for (let otherIndex = index + 1; otherIndex < wires.length; otherIndex++) {
      const otherWire = wires[otherIndex]
      const overlapMm =
        Math.min(wire.longitudinalMaxMm, otherWire.longitudinalMaxMm) -
        Math.max(wire.longitudinalMinMm, otherWire.longitudinalMinMm)
      if (overlapMm <= MIN_OVERLAP_LENGTH_MM) continue
      const separationMm = Math.abs(
        wire.lateralOffsetMm - otherWire.lateralOffsetMm,
      )
      if (
        separationMm >
        (wire.widthMm + otherWire.widthMm) / 2 + UNION_TOLERANCE_MM
      )
        continue
      parents[findRootIndex({ index: otherIndex, parents })] = findRootIndex({
        index,
        parents,
      })
    }
  }
  const groups = new Map<number, WireGroup>()
  for (const [index, wire] of wires.entries()) {
    const rootIndex = findRootIndex({ index, parents })
    const group = groups.get(rootIndex)
    if (group) group.push(wire)
    else groups.set(rootIndex, [wire])
  }
  return groups.values()
}
