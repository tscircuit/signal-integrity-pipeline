import {
  SECTION_TOLERANCE_MM,
  type SectionKey,
} from "./copper-geometry-sweep-shared"
import type { WireSection } from "./copper-geometry-types"

/** Join consecutive intervals whose wires and references are unchanged. */
export function mergeSections(sections: WireSection[]): WireSection[] {
  const merged: WireSection[] = []
  const previousIndices = new Map<SectionKey, number>()
  for (const section of sections) {
    const key = JSON.stringify([
      section.wires.map((wire) => wire.wireIndex),
      section.references,
    ])
    const index = previousIndices.get(key)
    if (
      index !== undefined &&
      Math.abs(merged[index].endMm - section.startMm) < SECTION_TOLERANCE_MM
    ) {
      merged[index] = { ...merged[index], endMm: section.endMm }
      continue
    }
    previousIndices.set(key, merged.length)
    merged.push(section)
  }
  return merged
}
