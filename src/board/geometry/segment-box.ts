import { Box } from "@flatten-js/core"
import type { LayerRef } from "circuit-json"
import { type CopperBox, copperBox } from "./copper-box"
import type { RoutedPoint } from "./types"
import { wireRadius } from "./wire-radius"

/** Bound a wire by the widest radius at its endpoints and its approach and exit layers. */
export function segmentBox({
  start,
  end,
  boardLayers,
}: {
  start: RoutedPoint
  end: RoutedPoint
  boardLayers: readonly LayerRef[]
}): CopperBox {
  const radius = Math.max(wireRadius(start), wireRadius(end))
  const xy = new Box(
    Math.min(start.x, end.x) - radius,
    Math.min(start.y, end.y) - radius,
    Math.max(start.x, end.x) + radius,
    Math.max(start.y, end.y) + radius,
  )
  const occupiedLayers: LayerRef[] = []
  if (end.route_type === "via") {
    occupiedLayers.push(end.from_layer)
  } else {
    occupiedLayers.push(end.layer)
    if (start.route_type === "via") occupiedLayers.push(start.to_layer)
    else occupiedLayers.push(start.layer)
  }
  return copperBox({ xy, occupiedLayers, boardLayers })
}
