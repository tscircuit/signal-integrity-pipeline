import type { Scope } from "../model"
import { groupWiresByGap } from "./copper/group-wires-by-gap"
import { roundWireCoordinate } from "./copper/round-wire-coordinate"
import {
  SECTION_TOLERANCE_MM,
  type SectionSweepGeometry,
} from "./copper-geometry-sweep-shared"
import type { TraceWire, WireSection } from "./copper-geometry-types"
import { findReferenceBoundariesMm } from "./find-reference-boundaries-mm"
import { groupSectionReferences } from "./group-section-references"

/** Partition one parallel direction at changes in nearby copper and references. */
export function sweepDirection({
  geometry,
  wires,
  copperScope,
}: {
  geometry: SectionSweepGeometry
  wires: TraceWire[]
  copperScope: Scope
}): WireSection[] {
  const positionsMm = wires.flatMap((wire) => [
    wire.longitudinalMinMm,
    wire.longitudinalMaxMm,
    ...findReferenceBoundariesMm({ wire, geometry }),
  ])
  const boundariesMm = [...new Set(positionsMm.map(roundWireCoordinate))].sort(
    (a, b) => a - b,
  )
  const sections: WireSection[] = []
  for (let index = 1; index < boundariesMm.length; index++) {
    const startMm = boundariesMm[index - 1]
    const endMm = boundariesMm[index]
    if (endMm - startMm < SECTION_TOLERANCE_MM) continue
    for (const profile of groupSectionReferences({
      geometry,
      wires,
      interval: { startMm, endMm },
      copperScope,
    })) {
      const groups = groupWiresByGap({
        wires: profile.wires,
        gapMm: copperScope.nearbyGapMm,
      })
      for (const group of groups) {
        if (
          group.every((wire) =>
            copperScope.nearbyRailPcbTraceIds.includes(wire.pcbTraceId),
          )
        )
          continue
        sections.push({
          startMm,
          endMm,
          wires: group,
          references: profile.references,
        })
      }
    }
  }
  return sections
}
