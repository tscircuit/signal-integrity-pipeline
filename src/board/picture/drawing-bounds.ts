import { type GraphicsObject, getBounds, type Viewbox } from "graphics-debug"
import { getBoardBounds } from "../route-visual/get-board-bounds"
import type { CircuitJson } from "../schema"

/** Use the board's extent when the drawing carries no geometry. */
export function drawingBounds({
  circuit,
  drawing,
}: {
  circuit: CircuitJson
  drawing: GraphicsObject
}): Viewbox {
  if (
    (
      ["lines", "rects", "circles", "polygons", "points", "texts"] as const
    ).some((key) => drawing[key]?.length)
  ) {
    return getBounds(drawing)
  }
  return getBoardBounds(circuit)
}
