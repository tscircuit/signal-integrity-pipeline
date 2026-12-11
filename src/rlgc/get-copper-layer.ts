import type { LayerRef } from "circuit-json"
import { fail } from "./diagnostics"
import type { CopperLayer } from "./wire-cross-section-shared"

/** Resolve the material and dimensions of a named board copper layer. */
export function getCopperLayer({
  copperLayers,
  layer,
}: {
  copperLayers: readonly CopperLayer[]
  layer: LayerRef
}): CopperLayer {
  const copperLayer = copperLayers.find(({ name }) => name === layer)
  if (!copperLayer)
    fail({
      code: "cross_section_geometry",
      text: `Missing stackup copper layer ${layer}`,
    })
  return copperLayer
}
