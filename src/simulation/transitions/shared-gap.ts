import type { PcbVia } from "circuit-json"
import { validateMatrix } from "../../extraction"
import { calculateMatrixInverse } from "../../rlgc"
import { POST_INDUCTANCE_PER_MM } from "./barrel-constants"
import { filamentIntegral } from "./filament-integral"
import { postField } from "./post-field"

/** One through current with both exterior leads measured from the facing plane surfaces. */
export interface GapSignal {
  signal: PcbVia
  direction: number
  lowerLeadMm: number
  upperLeadMm: number
}

/** Signed loop inductance row and stitch shares with every other signal current zero. */
export interface GapResponse {
  inductanceH: number[]
  fractions: number[]
}

/** Solve the shared parallel-plane gap once per potential excitation, then change to unit currents. */
export function sharedGap({
  signals,
  candidates,
  height,
  platingMm,
  subdivisions,
}: {
  signals: GapSignal[]
  candidates: PcbVia[]
  height: number
  platingMm: number
  subdivisions: number
}): GapResponse[] {
  const posts = [...signals.map((s) => s.signal), ...candidates]
  const response = postField({
    posts,
    signals: signals.length,
    height,
    platingMm,
    subdivisions,
    partial: posts.map(() => posts.map(() => 0)),
  })
  // The field iteration stops at sqrt(epsilon) relative residual. Check
  // reciprocity at that scale rather than accepting percent-level mismatch.
  const { matrix } = validateMatrix({
    a: response.map((row) => row.slice(0, signals.length)),
    name: "via signal currents",
    tolerance: Math.sqrt(Number.EPSILON),
  })
  const gap = calculateMatrixInverse(matrix)
  const rows = signals.map(
    ({ signal, direction, lowerLeadMm, upperLeadMm }, i) => {
      const d = signal.hole_diameter / 2 + platingMm
      const leads =
        filamentIntegral({ z: lowerLeadMm, d }) +
        filamentIntegral({ z: upperLeadMm, d })
      return gap[i].map((value, j) => {
        if (i === j) return (value + leads) * POST_INDUCTANCE_PER_MM
        const other = signals[j]
        const spacing = Math.hypot(
          signal.x - other.signal.x,
          signal.y - other.signal.y,
        )
        // The integral over [0,a] x [0,b] is half the sum of the two
        // square integrals minus the square over the unmatched length.
        let mutual = value
        for (const [a, b] of [
          [lowerLeadMm, other.lowerLeadMm],
          [upperLeadMm, other.upperLeadMm],
        ]) {
          if (a === 0 || b === 0) continue
          mutual +=
            (filamentIntegral({ z: a, d: spacing }) +
              filamentIntegral({ z: b, d: spacing }) -
              filamentIntegral({ z: a - b, d: spacing })) /
            2
        }
        return mutual * direction * other.direction * POST_INDUCTANCE_PER_MM
      })
    },
  )
  const checked = validateMatrix({
    a: rows,
    name: "via loop inductances",
    tolerance: Math.sqrt(Number.EPSILON),
  })
  return checked.matrix.map((inductanceH, i) => ({
    inductanceH,
    fractions: candidates.map(
      (_, k) =>
        -gap[i].reduce(
          (sum, v, j) => sum + v * response[j][signals.length + k],
          0,
        ),
    ),
  }))
}
