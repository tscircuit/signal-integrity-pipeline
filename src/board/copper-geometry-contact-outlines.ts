import type { Polygon } from "@flatten-js/core"
import type { Scope } from "../model"
import type { WireChord } from "./copper-geometry-simplify"
import type { TraceWire } from "./copper-geometry-types"
import type { UnionedWire } from "./copper-geometry-union"
import { getWireOutline } from "./get-wire-outline"

/** Actual copper contributing to a modeled wire interval. */
export interface WireOutline {
  modeledWire: TraceWire
  physicalWire: TraceWire
  outline: Polygon
  startCap?: Polygon
  endCap?: Polygon
}

/** Associate physical copper with every modeled interval it contributes to. */
export function getWireOutlines({
  mergedWires,
  chords,
  copperScope,
}: {
  mergedWires: UnionedWire[]
  chords: WireChord[]
  copperScope: Scope
}): WireOutline[] {
  const outlines: WireOutline[] = []
  for (const { wire: modeledWire, contributingWires } of mergedWires) {
    for (const chord of contributingWires) {
      if (copperScope.nearbyRailPcbTraceIds.includes(chord.pcbTraceId)) continue
      for (const physicalWire of chords[chord.wireIndex].physicalWires) {
        const outline = getWireOutline({ modeledWire, physicalWire, chord })
        if (outline) outlines.push(outline)
      }
    }
  }
  return outlines
}
