import type { ReferencePour } from "../copper-geometry-types"
import type { CopperLayer } from "../stackup"
import type { PourSurface } from "./pour-surface"

/** Resolve the nearer face of a reference layer. */
export function getReferenceSurface({
  signal,
  pour,
  layer,
}: {
  signal: CopperLayer
  pour: ReferencePour
  layer: CopperLayer
}): PourSurface {
  const isAboveSignal = layer.zMinMm > signal.zMaxMm
  let surfaceZMm = layer.zMaxMm
  let verticalGapMm = signal.zMinMm - surfaceZMm
  if (isAboveSignal) {
    surfaceZMm = layer.zMinMm
    verticalGapMm = surfaceZMm - signal.zMaxMm
  }
  return {
    pour,
    reference: {
      pcbCopperPourId: pour.pcbCopperPourId,
      sourceNetId: pour.sourceNetId,
      layer: pour.layer,
      surfaceZMm,
    },
    isAboveSignal,
    verticalGapMm,
  }
}
