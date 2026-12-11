import type { WireSection } from "../board"
import type { IndexedWireSection } from "./transmission-line-rlgc-shared"

/** Enumerate pairs incrementally without allocating an entire work queue. */
export function* enumerateWirePairs(
  wireSections: readonly WireSection[],
): IterableIterator<IndexedWireSection> {
  for (const [wireSectionIndex, wireSection] of wireSections.entries()) {
    for (const [firstPosition, firstWire] of wireSection.wires.entries()) {
      for (
        let secondPosition = firstPosition + 1;
        secondPosition < wireSection.wires.length;
        secondPosition++
      ) {
        yield {
          wireSectionIndex,
          wireSection: {
            ...wireSection,
            wires: [firstWire, wireSection.wires[secondPosition]],
          },
        }
      }
    }
  }
}
