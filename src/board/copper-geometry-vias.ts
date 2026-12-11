import type { CopperVia } from "./copper-geometry-types"
import { getViaLayers } from "./get-via-layers"
import type { PcbViaId } from "./ids"
import type { LayerRef } from "./schema"

/** Resolve the canonical barrel span and keep one entry for each physical via. */
export function collectCopperVias({
  scopedVias,
  embeddedVias,
  boardLayers,
  allowsBlindVias,
}: {
  scopedVias: CopperVia[]
  embeddedVias: CopperVia[]
  boardLayers: readonly LayerRef[]
  allowsBlindVias: boolean
}): CopperVia[] {
  const seenPcbViaIds = new Set<PcbViaId>()
  const vias: CopperVia[] = []
  for (const via of [...scopedVias, ...embeddedVias]) {
    if (via.pcbViaId !== undefined) {
      if (seenPcbViaIds.has(via.pcbViaId)) continue
      seenPcbViaIds.add(via.pcbViaId)
    }
    const layers = getViaLayers({ via, boardLayers, allowsBlindVias })
    vias.push({ ...via, layers })
  }
  return vias
}
