import type { TraceWire } from "./copper-geometry-types"
import { wireEndKey } from "./wire-end-key"

/** How many wire ends meet at each layer and position. */
export function countWireEnds(
  wires: readonly TraceWire[],
): ReadonlyMap<string, number> {
  const ends = new Map<string, number>()
  for (const wire of wires) {
    for (const point of [wire.startPoint, wire.endPoint]) {
      const key = wireEndKey({ layer: wire.layer, point })
      ends.set(key, (ends.get(key) ?? 0) + 1)
    }
  }
  return ends
}
