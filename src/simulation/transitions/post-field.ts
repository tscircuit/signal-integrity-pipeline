import type { PcbVia } from "circuit-json"
import { type Matrix, symmetrize } from "../../kernel"
import { calculateMatrixInverse } from "../../rlgc"

/** Give each round post one potential while allowing surface current to redistribute. */
export function postField({
  posts,
  platingMm,
  subdivisions,
}: {
  posts: PcbVia[]
  platingMm: number
  subdivisions: number
}): Matrix {
  const radii = posts.map((p) => p.hole_diameter / 2 + platingMm)
  let diameter = 0
  for (const [i, a] of posts.entries()) {
    for (let j = 0; j < i; j++) {
      const b = posts[j]
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      if (distance <= radii[i] + radii[j])
        throw new Error("Overlapping return posts")
      diameter = Math.max(diameter, distance + radii[i] + radii[j])
    }
  }
  // Place the reference outside the group. Its constant cancels in closed loops.
  const scale = 2 * diameter
  const points = posts.flatMap((post, i) =>
    Array.from({ length: subdivisions }, (_, k) => {
      const angle = (2 * Math.PI * k) / subdivisions
      return {
        i,
        x: post.x + radii[i] * Math.cos(angle),
        y: post.y + radii[i] * Math.sin(angle),
      }
    }),
  )
  const kernel = points.map((a) =>
    points.map((b) => {
      // The product of the other chord lengths on a unit circle is N.
      // This diagonal recovers log(scale/radius) for uniform surface current.
      if (a === b) return Math.log((scale * subdivisions) / radii[a.i])
      return Math.log(scale / Math.hypot(a.x - b.x, a.y - b.y))
    }),
  )
  const currents = calculateMatrixInverse(kernel)
  const totals = posts.map(() => posts.map(() => 0))
  for (const [i, a] of points.entries()) {
    for (const [j, b] of points.entries()) totals[a.i][b.i] += currents[i][j]
  }
  return symmetrize(calculateMatrixInverse(totals))
}
