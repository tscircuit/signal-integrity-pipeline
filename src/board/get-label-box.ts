import { Box } from "@flatten-js/core"
import type { Point } from "graphics-debug"

/** The center of a label box supplies both its text and backing positions. */
export function getLabelBox({
  x,
  y,
  widthMm,
  heightMm,
}: Point & { widthMm: number; heightMm: number }): Box {
  return new Box(
    x - widthMm / 2,
    y - heightMm / 2,
    x + widthMm / 2,
    y + heightMm / 2,
  )
}
