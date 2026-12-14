import type { Scope } from "../model"
import { getWirePoint } from "./copper/get-wire-point"
import type { LongitudinalInterval } from "./copper/longitudinal-interval"
import { findWireReferences } from "./copper-geometry-references"
import type {
  ReferenceProfileKey,
  SectionProfile,
  SectionSweepGeometry,
} from "./copper-geometry-sweep-shared"
import type { TraceWire } from "./copper-geometry-types"
import { fail } from "./diagnostics"

/** Collect active wires under each exact reference profile. */
export function groupSectionReferences({
  geometry,
  wires,
  interval,
  copperScope,
}: {
  geometry: SectionSweepGeometry
  wires: TraceWire[]
  interval: LongitudinalInterval
  copperScope: Scope
}): Iterable<SectionProfile> {
  const profiles = new Map<ReferenceProfileKey, SectionProfile>()
  const positionMm = (interval.startMm + interval.endMm) / 2
  for (const wire of wires) {
    if (
      wire.longitudinalMinMm > positionMm ||
      wire.longitudinalMaxMm < positionMm
    )
      continue
    const references = findWireReferences({
      geometry,
      wire,
      positionMm,
      interval,
    })
    if (!references.length) {
      if (copperScope.nearbyRailPcbTraceIds.includes(wire.pcbTraceId)) continue
      const point = getWirePoint({ wire, positionMm })
      fail(
        "stackup",
        `${wire.pcbTraceId} ${wire.layer} at ${point}: no actual reference pour`,
        {
          subjects: [{ kind: "record", id: wire.pcbTraceId }],
          hint: "Provide continuous reference copper or explicitly bound the edge approximation with referenceEdgeLimitMm.",
        },
      )
    }
    const key = JSON.stringify(references)
    const profile = profiles.get(key)
    if (profile) profile.wires.push(wire)
    else profiles.set(key, { wires: [wire], references })
  }
  return profiles.values()
}
