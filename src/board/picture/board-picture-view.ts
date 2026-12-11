import type { GraphicsObject, Viewbox } from "graphics-debug"
import type { CircuitJson } from "../schema"
import { drawingBounds } from "./drawing-bounds"

/** Keep a visible view box for drawings with coincident coordinates. */
const MINIMUM_EXTENT_MM = 1e-3

/** Pad drawings without an explicit camera. */
const DRAWING_MARGIN = 0.04

/** The camera: the drawing's `camera` frame, else its bounds with a margin, else the whole board. */
export function boardPictureView({
  circuit,
  drawing,
}: {
  circuit: CircuitJson
  drawing: GraphicsObject
}): Viewbox {
  const frame = drawing.rects?.find(
    (rect) => rect.label === "camera" || rect.layer === "frame",
  )
  if (frame)
    return {
      minX: frame.center.x - frame.width / 2,
      maxX: frame.center.x + frame.width / 2,
      minY: frame.center.y - frame.height / 2,
      maxY: frame.center.y + frame.height / 2,
    }
  const box = drawingBounds({ circuit, drawing })
  const margin =
    Math.max(box.maxX - box.minX, box.maxY - box.minY, MINIMUM_EXTENT_MM) *
    DRAWING_MARGIN
  return {
    minX: box.minX - margin,
    maxX: box.maxX + margin,
    minY: box.minY - margin,
    maxY: box.maxY + margin,
  }
}
