import type { CopperBounds } from "./copper-bounds"

/** Planar bounding box of one candidate or channel feature in millimetres. */
export interface CopperBox {
  xy: CopperBounds
}
