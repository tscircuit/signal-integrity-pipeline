import type { PcbVia } from "circuit-json"
import { hypotenuse } from "../../kernel"
import { MM_PER_METRE, POST_INDUCTANCE_PER_MM } from "./barrel-constants"
import { filamentIntegral } from "./filament-integral"
import { postField } from "./post-field"

/** SI definition of vacuum light speed in metres per second. */
export const LIGHT_SPEED = 299_792_458

/** Minimum-energy return through parallel posts between two equipotential planes. */
export interface ReturnLoop {
  planeSpreading: boolean
  inductanceH: number
  stitches: {
    id: PcbVia["pcb_via_id"]
    currentFraction: number
    distanceMm: number
    vacuumTransitSeconds: number
  }[]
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
  const posts = [signal, ...candidates]
  const [start, end] = returnSpan
  const low = Math.max(Math.min(...signalSpan), Math.min(start, end))
  const high = Math.min(Math.max(...signalSpan), Math.max(start, end))
  const height = high - low
  const planeSpreading =
    height > 0 && (signalSpan[1] - signalSpan[0]) * (end - start) > 0
  let inside = signalSpan
  if (planeSpreading) {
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
      if (!planeSpreading) return filament
      // Replace only the common span. Preserve the finite-post terms for
      // unmatched return lengths and their mutuals with the common span.
      if (i !== 0 || j !== 0)
        return filament - filamentIntegral({ z: height, d })
      // The exterior signal leads are screened from the gap and each other.
      return (
        filamentIntegral({ z: signalSpan[0] - inside[0], d }) +
        filamentIntegral({ z: signalSpan[1] - inside[1], d })
      )
    }),
  )
  let gap = 0
  if (planeSpreading) gap = height
  const [[total, ...returns]] = postField({
    signals: 1,
    posts,
    platingMm,
    subdivisions,
    height: gap,
    partial,
  })
  if (!(total > 0 && Number.isFinite(total)))
    throw new Error("Invalid via loop inductance")
  return {
    planeSpreading,
    inductanceH: POST_INDUCTANCE_PER_MM / total,
    stitches: returns.map((weight, i) => {
      const via = posts[i + 1]
      const distanceMm = hypotenuse(via.x - signal.x, via.y - signal.y)
      return {
        id: via.pcb_via_id,
        currentFraction: -weight / total,
        distanceMm,
        vacuumTransitSeconds: distanceMm / (MM_PER_METRE * LIGHT_SPEED),
      }
    }),
  }
}
