import type { Circle } from "graphics-debug"
import { toBoardPoint } from "./copper/to-board-point"
import type { CopperPoint } from "./geometry/types"

/** Graphics circles have fixed stroke widths, so make a ring from two fills. */
export function drawRing({
  point,
  radiusMm,
  borderMm,
  color,
  label,
}: {
  point: Readonly<CopperPoint>
  radiusMm: number
  borderMm: number
  color: string
  label: string
}): Circle[] {
  const center = toBoardPoint(point)
  return [
    { center, radius: radiusMm, fill: color, label },
    { center, radius: radiusMm - borderMm, fill: "white", label },
  ]
}
