import type { TraceWire } from "./copper-geometry-types"

/** Direction of travel relative to the wire's canonical axis. */
export function getWireOrientation(wire: TraceWire): number {
  const [x, y] = wire.direction
  const dx = wire.endPoint[0] - wire.startPoint[0]
  const dy = wire.endPoint[1] - wire.startPoint[1]
  if (dx * x + dy * y > 0) return 1
  return -1
}
