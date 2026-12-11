import type { Ring } from "circuit-json"
import { hypotenuse } from "../../kernel"
import { POUR_CHORD_TOLERANCE_MM } from "./normalize-reference-pour-shared"

/** Keep shallow arcs as chords before converting bulges to ill-conditioned circle centers. */
export function flattenShallowArcs(ring: Ring): Ring {
  return {
    ...ring,
    vertices: ring.vertices.map((start, index) => {
      if (start.bulge === undefined) return start
      const end = ring.vertices[(index + 1) % ring.vertices.length]
      const chordMm = hypotenuse(end.x - start.x, end.y - start.y)
      if ((Math.abs(start.bulge) * chordMm) / 2 > POUR_CHORD_TOLERANCE_MM)
        return start
      return { ...start, bulge: 0 }
    }),
  }
}
