import type { PcbVia } from "circuit-json"
import { hypotenuse } from "../../kernel"
import { calculateMatrixInverse } from "../../rlgc"
import { POST_INDUCTANCE_PER_MM } from "./barrel-constants"

/** Keep the dense local return solve bounded on boards with large via fences. */
const MAX_STITCHES = 8

/** Minimum-energy return through parallel posts between two equipotential planes. */
interface ReturnLoop {
  planeSpreading: boolean
  inductanceH: number
  stitches: { id: PcbVia["pcb_via_id"]; currentFraction: number }[]
}

/** Use the parallel-plane magnetic Green function for spanning barrels and free filaments for partial spans. */
export function returnLoop({
  signal,
  candidates,
  signalSpan,
  returnSpan,
  platingMm,
}: {
  signal: PcbVia
  candidates: PcbVia[]
  signalSpan: readonly [number, number]
  returnSpan: readonly [number, number]
  platingMm: number
}): ReturnLoop {
  const posts = [signal, ...candidates.slice(0, MAX_STITCHES)]
  const [start, end] = returnSpan
  const height = Math.abs(end - start)
  const planeSpreading =
    (signalSpan[1] - signalSpan[0]) * (end - start) > 0 &&
    Math.min(...signalSpan) <= Math.min(start, end) &&
    Math.max(...signalSpan) >= Math.max(start, end)
  const partial = posts.map((a, i) =>
    posts.map((b, j) => {
      let d = hypotenuse(a.x - b.x, a.y - b.y)
      if (i === j) d = a.hole_diameter / 2 + platingMm
      if (!(d > 0)) throw new Error("Overlapping return posts")
      // Twice integrating 1/sqrt(d²+z²) gives this even primitive up to a constant.
      /** Evaluate the primitive in mm without cancellation for small offsets. */
      const integral = (z: number): number =>
        z * Math.asinh(z / d) - z ** 2 / (hypotenuse(z, d) + d)
      if (planeSpreading) {
        // For uniform current through the plane gap, B = mu I/(2 pi r).
        // Integrating radial energy gives a log kernel. The arbitrary
        // length reference cancels because every loop has zero net current.
        const gap = height * Math.log(height / d)
        if (i !== 0 || j !== 0) return gap
        // The two exterior signal leads lie on opposite sides of ideal
        // shielding planes. Keep their separate free-space self terms.
        return (
          gap + integral(signalSpan[0] - start) + integral(signalSpan[1] - end)
        )
      }
      const [a0, a1] = i === 0 ? signalSpan : returnSpan
      const [b0, b1] = j === 0 ? signalSpan : returnSpan
      return (
        (integral(a1 - b0) +
          integral(a0 - b1) -
          integral(a0 - b0) -
          integral(a1 - b1)) /
        2
      )
    }),
  )
  // Each loop carries +1 on the signal and -1 on its own ground post.
  const loops = partial
    .slice(1)
    .map((row, i) =>
      row
        .slice(1)
        .map(
          (mutual, j) =>
            partial[0][0] - partial[0][i + 1] - partial[0][j + 1] + mutual,
        ),
    )
  const weights = calculateMatrixInverse(loops).map((row) =>
    row.reduce((sum, x) => sum + x, 0),
  )
  const total = weights.reduce((sum, x) => sum + x, 0)
  if (!(total > 0 && Number.isFinite(total)))
    throw new Error("Invalid via loop inductance")
  return {
    planeSpreading,
    inductanceH: POST_INDUCTANCE_PER_MM / total,
    stitches: weights.map((weight, i) => ({
      id: posts[i + 1].pcb_via_id,
      currentFraction: weight / total,
    })),
  }
}
