import type { RouteEnergy } from "../route-energy"
import { spiceCoefficient } from "./spice-coefficient"

/** Coupled series matrix: normalized reciprocal R multiport or mutually coupled inductors. */
export function seriesEnergy({
  tag,
  before,
  after,
  matrix,
  kind,
}: {
  tag: string
  before: string[]
  after: string[]
  matrix: RouteEnergy
  kind: "R" | "L"
}): string[] {
  const lines: string[] = []
  for (let i = 0; i < before.length; i++) {
    if (before[i] === after[i]) continue
    if (kind !== "R") {
      lines.push(
        `L${tag}${i} ${before[i]} ${after[i]} ${spiceCoefficient(matrix.rows[i].get(i) ?? 0)}`,
      )
      continue
    }
    const resistance = matrix.rows[i].get(i) ?? 0
    const terms = matrix.entries(i).filter(([j]) => {
      return j !== i && before[j] !== after[j]
    })
    if (!terms.length) {
      lines.push(
        `R${tag}${i} ${before[i]} ${after[i]} ${spiceCoefficient(resistance)}`,
      )
      continue
    }
    // x = sqrt(diag(R)) I; the auxiliary KCL is normalized R x = V/sqrt(diag(R)).
    // Opposite G stamps are lossless gyrators. No tiny CCVS voltage differences or sensor currents.
    const current = `${tag}r${i}`
    const scale = 1 / Math.sqrt(resistance)
    lines.push(
      `R${tag}${i} ${current} 0 1`,
      `G${tag}I${i} ${before[i]} ${after[i]} ${current} 0 ${spiceCoefficient(scale)}`,
      `G${tag}V${i} ${current} 0 ${before[i]} ${after[i]} ${spiceCoefficient(-scale)}`,
    )
    for (const [j, mutual] of terms) {
      const normalized = mutual / Math.sqrt(resistance * matrix.rows[j].get(j)!)
      lines.push(
        `G${tag}${i}_${j} ${current} 0 ${tag}r${j} 0 ${spiceCoefficient(normalized)}`,
      )
    }
  }
  if (kind !== "L") return lines
  for (let i = 0; i < before.length; i++) {
    if (before[i] === after[i]) continue
    for (const [j, mutual] of matrix.entries(i)) {
      if (j <= i || before[j] === after[j]) continue
      const self = (matrix.rows[i].get(i) ?? 0) * (matrix.rows[j].get(j) ?? 0)
      lines.push(
        `K${tag}${i}_${j} L${tag}${i} L${tag}${j} ${spiceCoefficient(mutual / Math.sqrt(self))}`,
      )
    }
  }
  return lines
}
