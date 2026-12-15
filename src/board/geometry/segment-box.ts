import { Box } from "@flatten-js/core"

import type { CopperBox } from "./copper-box"
import type { RoutedPoint } from "./types"
import { wireRadius } from "./wire-radius"

/** Bound a wire by the widest radius at its endpoints. */
export function segmentBox({
  start,
  end,
}: {
  start: RoutedPoint
  end: RoutedPoint
}): CopperBox {
  const radius = Math.max(wireRadius(start), wireRadius(end))
  const xy = new Box(
    Math.min(start.x, end.x) - radius,
    Math.min(start.y, end.y) - radius,
    Math.max(start.x, end.x) + radius,
    Math.max(start.y, end.y) + radius,
  )
  return { xy }
}
