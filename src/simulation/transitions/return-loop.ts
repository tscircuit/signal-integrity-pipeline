import type { PcbVia } from "circuit-json"
import { hypotenuse } from "../../kernel"
import { calculateMatrixInverse } from "../../rlgc"
import { POST_INDUCTANCE_PER_MM } from "./barrel-constants"
import { filamentIntegral } from "./filament-integral"
import { postField } from "./post-field"

/** Keep the dense local return solve bounded on boards with large via fences. */
const MAX_STITCHES = 8

/** Minimum-energy return through parallel posts between two equipotential planes. */
interface ReturnLoop {
  planeSpreading: boolean
  inductanceH: number
  stitches: { id: PcbVia["pcb_via_id"]; currentFraction: number }[]
}

/** Replace the common parallel filament interval with the ideal plane-gap magnetic kernel. */
export function returnLoop({
  signal,
  candidates,
  signalSpan,
  returnSpan,
  platingMm,
  subdivisions = 8,
}: {
  signal: PcbVia
  candidates: PcbVia[]
  signalSpan: readonly [number, number]
  returnSpan: readonly [number, number]
  platingMm: number
  subdivisions?: number
}): ReturnLoop {
  const posts = [signal, ...candidates.slice(0, MAX_STITCHES)]
  const [start, end] = returnSpan
  const low = Math.max(Math.min(...signalSpan), Math.min(start, end))
  const high = Math.min(Math.max(...signalSpan), Math.max(start, end))
  const height = high - low
  const planeSpreading =
    height > 0 && (signalSpan[1] - signalSpan[0]) * (end - start) > 0
  let inside = signalSpan
  let field: ReturnType<typeof postField> | undefined
  if (planeSpreading) {
    field = postField({ posts, platingMm, subdivisions })
    if (start < end) inside = [low, high]
    else inside = [high, low]
  }
  const partial = posts.map((a, i) =>
    posts.map((b, j) => {
      let d = hypotenuse(a.x - b.x, a.y - b.y)
      if (i === j) d = a.hole_diameter / 2 + platingMm
      if (!(d > 0)) throw new Error("Overlapping return posts")
      const [a0, a1] = i === 0 ? inside : returnSpan
      const [b0, b1] = j === 0 ? inside : returnSpan
      const filament =
        (filamentIntegral({ z: a1 - b0, d }) +
          filamentIntegral({ z: a0 - b1, d }) -
          filamentIntegral({ z: a0 - b0, d }) -
          filamentIntegral({ z: a1 - b1, d })) /
        2
      if (!field) return filament
      // Replace only the common span. Preserve the finite-post terms for
      // unmatched return lengths and their mutuals with the common span.
      const gap = height * field[i][j]
      if (i !== 0 || j !== 0)
        return gap + (filament - filamentIntegral({ z: height, d }))
      // The exterior signal leads are screened from the gap and each other.
      return (
        gap +
        filamentIntegral({ z: signalSpan[0] - inside[0], d }) +
        filamentIntegral({ z: signalSpan[1] - inside[1], d })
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
