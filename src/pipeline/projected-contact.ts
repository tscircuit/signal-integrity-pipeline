import { type Point as PlanarPoint, Vector } from "@flatten-js/core"
import type {
  CopperContact,
  CopperPointKey,
  CopperWire,
} from "./topology-copper-shared"

/** Project the actual area of copper contact onto the length of a wire. */
export function projectedContact({
  wire,
  key,
  points,
}: {
  wire: CopperWire
  key: CopperPointKey
  points: PlanarPoint[]
}): CopperContact {
  const positions = points.map((point) =>
    Math.max(
      0,
      Math.min(wire.length, new Vector(wire.origin, point).dot(wire.direction)),
    ),
  )
  return {
    key,
    start: Math.min(...positions),
    end: Math.max(...positions),
  }
}
