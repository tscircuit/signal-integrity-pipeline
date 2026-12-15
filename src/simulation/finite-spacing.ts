import type { CopperPoint } from "../board"
import { quadrature } from "../rlgc"
import type { CrossingSample } from "./crossing-samples"
import { projectPointOntoWire } from "./project-point-onto-wire"
import type { ObliqueCandidate } from "./route-oblique-shared"
import { findClosestWirePoints } from "./wire-proximity"

/** Integrate each finite centreline against the other over the same allotted length. */
export function finiteSpacing({
  candidate,
  lengthMm,
  refinement,
}: {
  candidate: ObliqueCandidate
  lengthMm: number
  refinement: number
}): CrossingSample[] {
  const { firstWire, secondWire } = candidate
  const { firstPoint, secondPoint } = findClosestWirePoints({
    firstWire,
    secondWire,
  })
  const samples: CrossingSample[] = []
  for (const [wire, other, closest] of [
    [firstWire, secondWire, firstPoint],
    [secondWire, firstWire, secondPoint],
  ] as const) {
    const [x, y] = wire.startPoint
    const dx = wire.endPoint[0] - x
    const dy = wire.endPoint[1] - y
    const length = Math.hypot(dx, dy)
    const at = Math.hypot(closest[0] - x, closest[1] - y)
    const start = Math.max(0, Math.min(length - lengthMm, at - lengthMm / 2))
    const step = lengthMm / refinement
    for (let i = 0; i < refinement; i++)
      for (const [t, weight] of quadrature) {
        const fraction = (start + (i + (1 + t) / 2) * step) / length
        const point: CopperPoint = [x + fraction * dx, y + fraction * dy]
        const projected = projectPointOntoWire({ point, wire: other })
        // Equal weights make the approximation reciprocal without counting the length twice.
        samples.push({
          offsetMm: Math.hypot(
            point[0] - projected[0],
            point[1] - projected[1],
          ),
          weightMm: (weight * step) / 2 / 2,
        })
      }
  }
  return samples
}
