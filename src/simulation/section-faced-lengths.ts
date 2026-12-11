import type { TraceWire } from "../board"
import type { Copper, Rlgc } from "../model"

/** Length each wire already faces each other trace, in millimetres, indexed by wire index. */
type FacedLengths = Partial<Record<TraceWire["sourceTraceId"], number>>[]

/** Length each wire faces each other trace inside its solved coupled sections. */
export function sectionFacedLengths({
  geometry,
  extracted,
}: {
  geometry: Copper
  extracted: Rlgc
}): FacedLengths {
  const faced: FacedLengths = geometry.wires.map(() => ({}))
  for (const section of extracted.solvedWireSections) {
    const lengthMm = section.endMm - section.startMm
    const traces = new Set(section.wires.map((wire) => wire.sourceTraceId))
    for (const wire of section.wires) {
      for (const sourceTraceId of traces) {
        if (sourceTraceId === wire.sourceTraceId) continue
        const before = faced[wire.wireIndex][sourceTraceId] ?? 0
        faced[wire.wireIndex][sourceTraceId] = before + lengthMm
      }
    }
  }
  return faced
}
