import type { Line } from "graphics-debug"
import { getWirePoint } from "./copper/get-wire-point"
import type { TraceWire } from "./copper-geometry-types"
import { planColors } from "./plan-visual-types"

/** Ticks stay outside the copper so ideal joins remain visible inside it. */
export function drawSectionBoundary({
  wire,
  positionMm,
  unitMm,
}: {
  wire: TraceWire
  positionMm: number
  unitMm: number
}): Line[] {
  const [centerX, centerY] = getWirePoint({ wire, positionMm })
  const [x, y] = wire.direction
  const innerMm = wire.widthMm / 2 + unitMm * 0.08
  const outerMm = innerMm + unitMm * 0.5
  return [-1, 1].map((side) => ({
    points: [innerMm, outerMm].map((distanceMm) => ({
      x: centerX - y * side * distanceMm,
      y: centerY + x * side * distanceMm,
    })),
    strokeWidth: unitMm * 0.18,
    strokeColor: planColors.ink,
  }))
}
