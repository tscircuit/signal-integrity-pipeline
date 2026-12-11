import type { CopperPoint } from "../board"
import type { WireEndpoints } from "./wire-proximity-shared"

/** Project a point onto a finite wire, including a wire reduced to one endpoint. */
export function projectPointOntoWire({
  point,
  wire: { startPoint, endPoint },
}: {
  point: Readonly<CopperPoint>
  wire: WireEndpoints
}): Readonly<CopperPoint> {
  const deltaXMm = endPoint[0] - startPoint[0]
  const deltaYMm = endPoint[1] - startPoint[1]
  const lengthSquaredMm2 = deltaXMm ** 2 + deltaYMm ** 2
  if (lengthSquaredMm2 === 0) return startPoint
  const projectionMm2 =
    (point[0] - startPoint[0]) * deltaXMm +
    (point[1] - startPoint[1]) * deltaYMm
  const fraction = Math.max(0, Math.min(1, projectionMm2 / lengthSquaredMm2))
  return [
    startPoint[0] + fraction * deltaXMm,
    startPoint[1] + fraction * deltaYMm,
  ]
}
