import type { TraceWire } from "../copper-geometry-types"
import type {
  RoutePositionLookup,
  UnrolledRoutePosition,
  UnrolledWireOffset,
} from "./route-unrolled-shared"

/** Bind a position lookup to the offsets of one unrolled route. */
export function routePositionLookup(
  offsets: ReadonlyMap<TraceWire["wireIndex"], UnrolledWireOffset>,
): RoutePositionLookup {
  return ({
    id,
    position,
  }: Parameters<RoutePositionLookup>[0]): UnrolledRoutePosition | undefined => {
    const entry = offsets.get(id)
    if (!entry) return undefined
    return { net: entry.net, distance: entry.offset + position - entry.start }
  }
}
