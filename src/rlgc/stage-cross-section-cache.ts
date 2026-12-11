import type { RlgcMatrices } from "./cross-section"
import { STAGE_CROSS_SECTION_CACHE_LIMIT } from "./transmission-line-rlgc-shared"

/** Evict the oldest insertion when a new solve fills the shared cache. */
export class StageCrossSectionCache extends Map<string, RlgcMatrices> {
  /** Only cache misses insert a matrix. */
  override set(key: string, matrices: RlgcMatrices): this {
    if (this.size >= STAGE_CROSS_SECTION_CACHE_LIMIT)
      this.delete(this.keys().next().value!)
    return super.set(key, matrices)
  }
}
