import { fail } from "./diagnostics"
import { finiteSpacing } from "./finite-spacing"
import type { ObliqueCandidate } from "./route-oblique-shared"

/** A parallel cross section's share of the allotted length. */
export interface CrossingSample {
  offsetMm: number
  weightMm: number
}

/** Integrate both arms of the shorter crossing trace, resolving the centre at the layer gap scale. */
export function crossingSamples({
  candidate,
  lengthMm,
  refinement,
  panels,
}: {
  candidate: ObliqueCandidate
  lengthMm: number
  refinement: number
  panels: number
}): CrossingSample[] {
  const { angleSine, section, crossingArmMm } = candidate
  if (crossingArmMm === undefined)
    return finiteSpacing({ candidate, lengthMm, refinement })
  const [a, b] = section.conductors
  const gapMm = Math.max(
    a.zMm - b.zMm - b.thicknessMm,
    b.zMm - a.zMm - a.thicknessMm,
  )
  if (!(gapMm > 0))
    fail(
      "electrical_input",
      "Crossing layers require a positive dielectric gap",
    )
  const scaleMm = gapMm / angleSine
  const shortMm = Math.min(crossingArmMm, lengthMm / 2)
  const samples: CrossingSample[] = []
  for (const armMm of [shortMm, lengthMm - shortMm]) {
    if (armMm === 0) continue
    // Midpoint rule on physical intervals. sinh spacing grows with distance
    // once lateral separation exceeds the face-to-face dielectric gap.
    const step = Math.asinh(armMm / scaleMm) / panels
    let start = 0
    for (let i = 1; i <= panels; i++) {
      const end = scaleMm * Math.sinh(i * step)
      samples.push({
        offsetMm: (angleSine * (start + end)) / 2,
        weightMm: end - start,
      })
      start = end
    }
  }
  return samples
}
