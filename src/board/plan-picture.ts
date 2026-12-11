import type { GraphicsObject } from "graphics-debug"

/** The plan drawing carries its own light board context and an explicit header frame. */
export function planPicture(drawing: GraphicsObject): boolean {
  return drawing.rects?.some((rect) => rect.layer === "frame") === true
}
