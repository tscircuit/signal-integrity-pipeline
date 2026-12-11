import type { LayerRef, Point } from "circuit-json"
import {
  COPPER_TOLERANCE_MM,
  type CopperPointKey,
} from "./topology-copper-shared"

/** Keep physical point identity stable across routes on the same layer. */
export function pointKey({
  point,
  layer,
}: {
  point: Point
  layer: LayerRef
}): CopperPointKey {
  const x = Math.round(point.x / COPPER_TOLERANCE_MM)
  const y = Math.round(point.y / COPPER_TOLERANCE_MM)
  return `${x},${y},${layer}`
}
