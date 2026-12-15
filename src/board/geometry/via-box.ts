import { Box } from "@flatten-js/core"
import type { PcbVia } from "circuit-json"
import type { CopperBox } from "./copper-box"

/** Bound the full outer disk of a routed via. */
export function viaBox(via: PcbVia): CopperBox {
  const radius = via.outer_diameter / 2
  const { x, y } = via
  const xy = new Box(x - radius, y - radius, x + radius, y + radius)
  return { xy }
}
