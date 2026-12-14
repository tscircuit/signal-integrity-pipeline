import type { PcbVia } from "circuit-json"
import type { Matrix } from "../../kernel"
import { postCurrents } from "./post-currents"

/** Currents by post for a unit potential difference from signal to all returns. */
export function postField({
  posts,
  platingMm,
  subdivisions,
  height,
  partial,
}: {
  posts: PcbVia[]
  platingMm: number
  subdivisions: number
  height: number
  partial: Matrix
}): number[] {
  if (height === 0) {
    return postCurrents({
      rows: partial.map((row, i) => Float64Array.from(row.slice(0, i + 1))),
      subdivisions: 1,
    })
  }
  const radii = posts.map((p) => p.hole_diameter / 2 + platingMm)
  for (const [i, a] of posts.entries()) {
    for (let j = 0; j < i; j++) {
      const b = posts[j]
      if (Math.hypot(a.x - b.x, a.y - b.y) <= radii[i] + radii[j])
        throw new Error("Overlapping return posts")
    }
  }
  if (posts.length === 2) {
    // Bipolar coordinate separation of disjoint circles. Write acosh(1+x)
    // as 2 asinh(sqrt(x/2)) to retain precision for a narrow wall gap.
    const [a, b] = posts
    const distance = Math.hypot(a.x - b.x, a.y - b.y)
    const sum = radii[0] + radii[1]
    const separation =
      2 *
      Math.asinh(
        Math.sqrt(
          ((distance - sum) * (distance + sum)) / (4 * radii[0] * radii[1]),
        ),
      )
    // With one return the net currents are equal and opposite. The
    // exterior filament terms depend only on these totals.
    const exterior =
      partial[0][0] + partial[1][1] - partial[0][1] - partial[1][0]
    const current = 1 / (height * separation + exterior)
    return [current, -current]
  }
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
  // Net current is zero. The arbitrary log reference (one mm) cancels.
  const rows = points.map((a, i) => {
    const row = new Float64Array(i + 1)
    for (let j = 0; j < i; j++) {
      const b = points[j]
      row[j] =
        partial[a.i][b.i] - height * Math.log(Math.hypot(a.x - b.x, a.y - b.y))
    }
    // Other chord lengths on the unit circle multiply to N.
    row[i] = partial[a.i][a.i] + height * Math.log(subdivisions / radii[a.i])
    return row
  })
  return postCurrents({ rows, subdivisions })
}
