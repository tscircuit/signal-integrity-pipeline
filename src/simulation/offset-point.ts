import { getWirePoint, type Point, type TraceWire } from "../board"

/** Project a position along a wire at a different transverse offset. */
export function offsetPoint({
  wire,
  position,
  transverse,
}: {
  wire: TraceWire
  position: number
  transverse: number
}): Point {
  const [x, y] = getWirePoint({
    wire: { ...wire, lateralOffsetMm: transverse },
    positionMm: position,
  })
  return { x, y }
}
