import type { Point } from "graphics-debug"
import type { CopperPoint } from "../board"

/** Convert route coordinates to the points used by drawing primitives. */
export function drawingPoint([x, y]: Readonly<CopperPoint>): Point {
  return { x, y }
}
