import { Point, Segment } from "@flatten-js/core"
import { roundWireCoordinate } from "./copper/round-wire-coordinate"
import type { ReferencePour, UnitDirection } from "./copper-geometry-types"
import type { CopperPoint } from "./geometry/types"

/** Find which side of the wire contains the closest edge of the reference pour. */
export function getPourSide({
  center,
  normal,
  pour,
}: {
  center: CopperPoint
  normal: UnitDirection
  pour: ReferencePour
}): number {
  const centerPoint = new Point(...center)
  let side = 0
  let gapMm = Infinity
  for (const ring of pour.polygon) {
    for (const [index, start] of ring.entries()) {
      const end = ring[(index + 1) % ring.length]
      const edge = new Segment(new Point(...start), new Point(...end))
      const [distanceMm, nearest] = centerPoint.distanceTo(edge)
      if (distanceMm >= gapMm) continue
      gapMm = distanceMm
      const offsetMm =
        (nearest.end.x - center[0]) * normal[0] +
        (nearest.end.y - center[1]) * normal[1]
      side = Math.sign(roundWireCoordinate(offsetMm))
    }
  }
  return side
}
