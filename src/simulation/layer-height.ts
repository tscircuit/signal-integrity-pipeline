import type { ReferenceSurface } from "../board"
import type { Copper } from "../model"

/** Copper layer mid-height in mm. */
export function layerHeight({
  layers,
  name,
}: {
  layers: Copper["stackup"]["copperLayers"]
  name: ReferenceSurface["layer"]
}): number {
  const layer = layers.find((layer) => layer.name === name)!
  return (layer.zMinMm + layer.zMaxMm) / 2
}
