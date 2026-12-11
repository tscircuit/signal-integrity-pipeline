import { hypotenuse } from "../kernel"
import type { TraceWire } from "./copper-geometry-types"
import { MIN_WIRE_LENGTH_MM, projectWire } from "./copper-geometry-wire"
import type { CopperPoint, RoutedPoint } from "./geometry/types"
import { getRouteLayer } from "./get-route-layer"

/** Extract the planar copper between two consecutive route points. */
export function extractWire({
  start,
  end,
  pcbTraceId,
  sourceTraceId,
  wireIndex,
}: {
  start: RoutedPoint
  end: RoutedPoint
} & Pick<TraceWire, "pcbTraceId" | "sourceTraceId" | "wireIndex">):
  | TraceWire
  | undefined {
  const layer = getRouteLayer({ point: start, side: "to_layer" })
  const entryLayer = getRouteLayer({ point: end, side: "from_layer" })
  if (layer !== entryLayer)
    throw new Error(`${pcbTraceId}: layer changes require explicit vias`)

  const lengthMm = hypotenuse(end.x - start.x, end.y - start.y)
  if (lengthMm < MIN_WIRE_LENGTH_MM) return undefined

  let departure = start
  if (departure.route_type === "via") departure = end
  if (departure.route_type === "via")
    throw new Error(`${pcbTraceId}: separated vias require a wire width`)
  if (departure.start_width !== undefined || departure.end_width !== undefined)
    throw new Error(
      `${pcbTraceId}: tapered routes need explicit width sections`,
    )

  const startPoint: CopperPoint = [start.x, start.y]
  const endPoint: CopperPoint = [end.x, end.y]
  return {
    pcbTraceId,
    sourceTraceId,
    wireIndex,
    layer,
    widthMm: departure.width,
    startPoint,
    endPoint,
    ...projectWire({ startPoint, endPoint, lengthMm }),
  }
}
