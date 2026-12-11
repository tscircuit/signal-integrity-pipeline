import type { CopperVia } from "./copper-geometry-types"
import type { LayerRef } from "./schema"

/** Validate declared copper layers before applying the board's via policy. */
export function getViaLayers({
  via,
  boardLayers,
  allowsBlindVias,
}: {
  via: CopperVia
  boardLayers: readonly LayerRef[]
  allowsBlindVias: boolean
}): LayerRef[] {
  const viaId = via.pcbViaId || via.pcbTraceId
  if (!via.layers.length) throw new Error(`via ${viaId}: missing copper layers`)
  const layerIndices = via.layers.map((layer) => {
    const layerIndex = boardLayers.indexOf(layer)
    if (layerIndex < 0)
      throw new Error(`via ${viaId}: unknown copper layer ${layer}`)
    return layerIndex
  })
  if (!allowsBlindVias) return [...boardLayers]
  const firstLayerIndex = Math.min(...layerIndices)
  const lastLayerIndex = Math.max(...layerIndices)
  const layers = boardLayers.slice(firstLayerIndex, lastLayerIndex + 1)
  if (layerIndices[0] > layerIndices[layerIndices.length - 1]) layers.reverse()
  return layers
}
