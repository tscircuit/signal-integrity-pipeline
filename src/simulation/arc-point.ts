import type { TraceWire } from "../board"
import {
  type ArcPoint,
  type ArcWire,
  CELL_POSITION_TOLERANCE,
} from "./route-ladder-steps-shared"

/** Locate a physical point along the original (simplified) polyline, including its bends. */
export function arcPoint({
  distance,
  run,
  arc,
}: {
  distance: number
  run: TraceWire[]
  arc: ReadonlyMap<number, ArcWire>
}): ArcPoint {
  const wire =
    run.find((wire) => {
      const { offset, length } = arc.get(wire.wireIndex)!
      return distance <= offset + length + CELL_POSITION_TOLERANCE
    }) ?? run.at(-1)!
  const entry = arc.get(wire.wireIndex)!
  const fraction = Math.max(
    0,
    Math.min(1, (distance - entry.offset) / entry.length),
  )
  const x =
    wire.startPoint[0] + fraction * (wire.endPoint[0] - wire.startPoint[0])
  const y =
    wire.startPoint[1] + fraction * (wire.endPoint[1] - wire.startPoint[1])
  return { wire, position: [x, y] }
}
