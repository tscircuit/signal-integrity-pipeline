import type { TraceWire } from "./copper-geometry-types"
import { roundCoordinate } from "./round-coordinate"

/** Identify a wire end by its copper layer and rounded board position. */
export function wireEndKey({
  layer,
  point,
}: {
  layer: TraceWire["layer"]
  point: Readonly<TraceWire["startPoint"]>
}): string {
  return `${layer}:${point.map(roundCoordinate).join(",")}`
}
