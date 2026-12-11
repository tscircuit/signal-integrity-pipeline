import type { Viewbox } from "graphics-debug"
import { MAX_FRAME_ASPECT_RATIO } from "./plan-view-shared"

/** Enlarge around the center to fit the maximum aspect ratio. */
export function fitBox(box: Viewbox): Viewbox {
  const widthMm = box.maxX - box.minX
  const heightMm = box.maxY - box.minY
  const x = (box.minX + box.maxX) / 2
  const y = (box.minY + box.maxY) / 2
  const halfWidthMm =
    Math.max(widthMm, heightMm / MAX_FRAME_ASPECT_RATIO, 1) / 2
  const halfHeightMm =
    Math.max(heightMm, widthMm / MAX_FRAME_ASPECT_RATIO, 1) / 2
  return {
    minX: x - halfWidthMm,
    maxX: x + halfWidthMm,
    minY: y - halfHeightMm,
    maxY: y + halfHeightMm,
  }
}
