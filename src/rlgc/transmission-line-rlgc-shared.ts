import type { WireSection } from "../board"

/** A wire pair or coupled wire group tied to its input section. */
interface IndexedWireSection {
  wireSectionIndex: number
  wireSection: WireSection
}

/** Bound the number of matrices retained for reuse across channel simulations. */
const STAGE_CROSS_SECTION_CACHE_LIMIT = 256

export { type IndexedWireSection, STAGE_CROSS_SECTION_CACHE_LIMIT }
