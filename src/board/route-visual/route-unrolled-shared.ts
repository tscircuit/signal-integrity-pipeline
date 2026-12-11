import type { TraceWire } from "../copper-geometry-types"
import type { RouteNet } from "../route-visual-view"

/** A net and the distance along it from the start of its unrolled copper. */
type UnrolledRoutePosition = {
  net: RouteNet
  distance: number
}

/** A wire's starting distance on its net. */
interface UnrolledWireOffset {
  net: RouteNet
  offset: number
  start: number
}

/** Resolve a wire position into a distance from the start of its net. */
type RoutePositionLookup = (location: {
  id: TraceWire["wireIndex"]
  position: number
}) => UnrolledRoutePosition | undefined

export type { UnrolledWireOffset, RoutePositionLookup, UnrolledRoutePosition }
