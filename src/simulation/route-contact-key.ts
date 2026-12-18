import { type CopperPoint, type TraceWire, wireEndKey } from "../board"

/** A copper layer and its rounded board coordinates. */
export type RouteContactKey = string

/** Identify a contact by its copper layer and rounded board position. */
export function routeContactKey({
  layer,
  point,
}: {
  layer: TraceWire["layer"]
  point: Readonly<CopperPoint>
}): RouteContactKey {
  return wireEndKey({ layer, point })
}
