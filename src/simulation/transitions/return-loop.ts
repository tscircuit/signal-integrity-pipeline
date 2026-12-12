import type { PcbVia } from "circuit-json"
import { hypotenuse } from "../../kernel"
import { calculateMatrixInverse } from "../../rlgc"
import { POST_INDUCTANCE_PER_MM } from "./barrel-constants"

/** Keep the dense local return solve bounded on boards with large via fences. */
const MAX_STITCHES = 8

/** Minimum-energy return through parallel posts between two equipotential planes. */
interface ReturnLoop {
  inductanceH: number
  stitches: { id: PcbVia["pcb_via_id"]; currentFraction: number }[]
}

/** Integrate the Neumann kernel along equal parallel segments, using outer radius for self terms. */
export function returnLoop({
  signal,
  candidates,
  heightMm,
  platingMm,
}: {
  signal: PcbVia
  candidates: PcbVia[]
  heightMm: number
  platingMm: number
}): ReturnLoop {
  const posts = [signal, ...candidates.slice(0, MAX_STITCHES)]
  const partial = posts.map((a, i) =>
    posts.map((b, j) => {
      let d = hypotenuse(a.x - b.x, a.y - b.y)
      if (i === j) d = a.hole_diameter / 2 + platingMm
      if (!(d > 0)) throw new Error("Overlapping return posts")
      const length = hypotenuse(heightMm, d)
      return heightMm * Math.asinh(heightMm / d) - heightMm ** 2 / (length + d)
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
    inductanceH: POST_INDUCTANCE_PER_MM / total,
    stitches: weights.map((weight, i) => ({
      id: posts[i + 1].pcb_via_id,
      currentFraction: weight / total,
    })),
  }
}
