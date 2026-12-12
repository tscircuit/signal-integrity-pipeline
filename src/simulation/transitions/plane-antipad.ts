import type { LayerRef } from "circuit-json"

/** Diameter of the largest circle around the barrel clear of a crossed plane. */
export interface PlaneAntipad {
  irregular?: true
  layer: LayerRef
  heightMm: number
  antipadMm: number
}
