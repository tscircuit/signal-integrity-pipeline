import { type Face, Segment } from "@flatten-js/core"
import type { Point } from "graphics-debug"
import { ARC_SAMPLES_PER_RADIAN, MIN_ARC_SAMPLES } from "./plan-shapes-shared"

/** Sample arcs from geometry so circular and rounded shapes keep their outlines. */
export function sampleFacePoints(face: Face): Point[] {
  return face.edges.flatMap(({ shape }) => {
    if (shape instanceof Segment) return [shape.start]
    const steps = Math.max(
      MIN_ARC_SAMPLES,
      Math.ceil(shape.sweep * ARC_SAMPLES_PER_RADIAN),
    )
    return Array.from({ length: steps }, (_, i) =>
      shape.pointAtLength((shape.length * i) / steps),
    ).filter((point) => point !== null)
  })
}
