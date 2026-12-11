import { groupWiresByGap, type WireGroup } from "./copper/group-wires-by-gap"
import type { UnionedWire } from "./copper-geometry-union"
import { UNION_TOLERANCE_MM } from "./copper-geometry-union-shared"
import { mergeWires } from "./merge-wires"

/** Partition connected wires at the ends of each copper overlap. */
export function unionWireGroup(wires: WireGroup): UnionedWire[] {
  if (wires.length === 1) return [{ wire: wires[0], contributingWires: wires }]
  const boundariesMm = [
    ...new Set(
      wires.flatMap(({ longitudinalMinMm, longitudinalMaxMm }) => [
        longitudinalMinMm,
        longitudinalMaxMm,
      ]),
    ),
  ].sort((a, b) => a - b)
  const mergedWires: UnionedWire[] = []
  for (let index = 1; index < boundariesMm.length; index++) {
    const longitudinalMinMm = boundariesMm[index - 1]
    const longitudinalMaxMm = boundariesMm[index]
    if (longitudinalMaxMm - longitudinalMinMm < UNION_TOLERANCE_MM) continue
    const midpointMm = (longitudinalMinMm + longitudinalMaxMm) / 2
    const active = wires.filter(
      (wire) =>
        wire.longitudinalMinMm < midpointMm &&
        wire.longitudinalMaxMm > midpointMm,
    )
    for (const group of groupWiresByGap({
      wires: active,
      gapMm: UNION_TOLERANCE_MM,
    }))
      mergedWires.push({
        wire: mergeWires({
          wires: group,
          longitudinalMinMm,
          longitudinalMaxMm,
        }),
        contributingWires: group,
      })
  }
  return mergedWires
}
