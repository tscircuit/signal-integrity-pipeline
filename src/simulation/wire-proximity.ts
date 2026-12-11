import type { CopperPoint } from "../board"
import { hypotenuse } from "../kernel"
import { projectPointOntoWire } from "./project-point-onto-wire"
import type { WireEndpoints } from "./wire-proximity-shared"

/** The closest point on each wire and their separation in millimeters. */
interface ClosestWirePoints {
  firstPoint: Readonly<CopperPoint>
  secondPoint: Readonly<CopperPoint>
  distanceMm: number
}

/** Find the closest points along two finite wire centerlines. */
export function findClosestWirePoints({
  firstWire,
  secondWire,
}: {
  firstWire: WireEndpoints
  secondWire: WireEndpoints
}): ClosestWirePoints {
  const { startPoint: firstStart, endPoint: firstEnd } = firstWire
  const { startPoint: secondStart, endPoint: secondEnd } = secondWire
  const firstDeltaXMm = firstEnd[0] - firstStart[0]
  const firstDeltaYMm = firstEnd[1] - firstStart[1]
  const secondDeltaXMm = secondEnd[0] - secondStart[0]
  const secondDeltaYMm = secondEnd[1] - secondStart[1]
  const determinantMm2 =
    firstDeltaXMm * secondDeltaYMm - firstDeltaYMm * secondDeltaXMm
  if (determinantMm2 !== 0) {
    const startDeltaXMm = secondStart[0] - firstStart[0]
    const startDeltaYMm = secondStart[1] - firstStart[1]
    const firstFraction =
      (startDeltaXMm * secondDeltaYMm - startDeltaYMm * secondDeltaXMm) /
      determinantMm2
    const secondFraction =
      (startDeltaXMm * firstDeltaYMm - startDeltaYMm * firstDeltaXMm) /
      determinantMm2
    if (
      firstFraction >= 0 &&
      firstFraction <= 1 &&
      secondFraction >= 0 &&
      secondFraction <= 1
    ) {
      const intersection: CopperPoint = [
        firstStart[0] + firstFraction * firstDeltaXMm,
        firstStart[1] + firstFraction * firstDeltaYMm,
      ]
      return {
        firstPoint: intersection,
        secondPoint: intersection,
        distanceMm: 0,
      }
    }
  }
  const pairs = [
    ...[firstStart, firstEnd].map(
      (firstPoint) =>
        [
          firstPoint,
          projectPointOntoWire({ point: firstPoint, wire: secondWire }),
        ] as const,
    ),
    ...[secondStart, secondEnd].map(
      (secondPoint) =>
        [
          projectPointOntoWire({ point: secondPoint, wire: firstWire }),
          secondPoint,
        ] as const,
    ),
  ]
  return pairs
    .map(([firstPoint, secondPoint]) => ({
      firstPoint,
      secondPoint,
      distanceMm: hypotenuse(
        firstPoint[0] - secondPoint[0],
        firstPoint[1] - secondPoint[1],
      ),
    }))
    .sort((first, second) => first.distanceMm - second.distanceMm)[0]
}
