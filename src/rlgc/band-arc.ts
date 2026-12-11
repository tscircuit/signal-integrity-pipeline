import type { Point } from "graphics-debug"
import { COUPLING_ARC_SEGMENTS } from "./transmission-line-rlgc-visual-shared"

/** One edge of a coupling band, offset from its center arc. */
export function bandArc({
  from,
  to,
  top,
  rise,
  offset,
}: {
  from: number
  to: number
  top: number
  rise: number
  offset: number
}): Point[] {
  return Array.from(
    {
      length: COUPLING_ARC_SEGMENTS + 1,
    },
    (_, t) => ({
      x: from + ((to - from) * t) / COUPLING_ARC_SEGMENTS,
      y:
        top + (rise + offset) * Math.sin((Math.PI * t) / COUPLING_ARC_SEGMENTS),
    }),
  )
}
