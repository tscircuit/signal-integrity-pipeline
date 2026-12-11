import type { Scope } from "../model"
import { type DirectionKey, getDirectionKey } from "./copper/get-direction-key"
import type { SectionSweepGeometry } from "./copper-geometry-sweep-shared"
import type { TraceWire, WireSection } from "./copper-geometry-types"
import { mergeSections } from "./merge-sections"
import { sweepDirection } from "./sweep-direction"

/** Section parallel signal and rail wires by their longitudinal and lateral geometry. */
export function sweepWireSections({
  geometry,
  copperScope,
}: {
  geometry: SectionSweepGeometry
  copperScope: Scope
}): WireSection[] {
  const directions = new Map<DirectionKey, TraceWire[]>()
  for (const wire of geometry.wires) {
    const directionKey = getDirectionKey(wire.direction)
    const group = directions.get(directionKey)
    if (group) group.push(wire)
    else directions.set(directionKey, [wire])
  }
  const sections = [...directions.values()].flatMap((wires) =>
    sweepDirection({ geometry, wires, copperScope }),
  )
  return mergeSections(sections)
}
