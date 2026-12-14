import type { PcbVia } from "circuit-json"
import type { Matrix } from "../../kernel"
import { postCurrents } from "./post-currents"

/** One row of post currents per signal excited at unit potential with other posts grounded. */
export function postField({
  posts,
  signals,
  platingMm,
  subdivisions,
  height,
  partial,
}: {
  posts: PcbVia[]
  signals: number
  platingMm: number
  subdivisions: number
  height: number
  partial: Matrix
}): Matrix {
  if (height === 0) {
    return [
      postCurrents({
        port: 0,
        rows: partial.map((row, i) => Float64Array.from(row.slice(0, i + 1))),
        stride: 1,
      }),
    ]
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
    return [[current, -current]]
  }
  // One total plus complete cosine/sine pairs. Rotation mixes only the
  // two coefficients at a given order. No privileged wall direction.
  const order = Math.floor(subdivisions / 2)
  const stride = 1 + 2 * order
  const rows = Array.from(
    { length: posts.length * stride },
    (_, i) => new Float64Array(i + 1),
  )
  for (const [i, a] of posts.entries()) {
    const start = i * stride
    rows[start][start] = partial[i][i] - height * Math.log(radii[i])
    // Density 2 sqrt(m) cos(mθ) or sin(mθ) per unit angular measure
    // has unit self energy for the negative log kernel.
    for (let k = 1; k < stride; k++) rows[start + k][start + k] = height
    for (let j = 0; j < i; j++) {
      const b = posts[j]
      const end = j * stride
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      const angle = Math.atan2(a.y - b.y, a.x - b.x)
      rows[start][end] = partial[i][j] - height * Math.log(distance)
      // Expand -Re log(D + a exp(iθ) - b exp(iφ)) by total degree.
      // The mixed coefficient is choose(m+n,m) (-a/D)^m (b/D)^n / (m+n).
      for (let degree = 1; degree <= 2 * order; degree++) {
        const real = Math.cos(degree * angle)
        const imaginary = Math.sin(degree * angle)
        let choose = 1
        for (let m = 0; m <= degree; m++) {
          const n = degree - m
          const weight = choose
          choose *= n / (m + 1)
          if (m > order || n > order) continue
          const scale =
            ((height * weight) / degree) *
            (-radii[i] / distance) ** m *
            (radii[j] / distance) ** n *
            Math.sqrt(Math.max(1, m) * Math.max(1, n))
          const row = start + Math.max(0, 2 * m - 1)
          const column = end + Math.max(0, 2 * n - 1)
          rows[row][column] = scale * real
          if (m) rows[row + 1][column] = scale * imaginary
          if (n) rows[row][column + 1] = scale * imaginary
          if (m && n) rows[row + 1][column + 1] = -scale * real
        }
      }
    }
  }
  return Array.from({ length: signals }, (_, port) =>
    postCurrents({ rows, stride, port }),
  )
}
