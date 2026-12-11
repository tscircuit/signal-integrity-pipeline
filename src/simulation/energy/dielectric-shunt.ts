import type { RouteEnergy } from "../route-energy"
import { MIN_SHUNT_CAPACITANCE } from "./shunt-energy-shared"
import { spiceCoefficient } from "./spice-coefficient"

/** Share the terminal's RC state and preserve its diagonal through serialization. */
export function dielectricShunt({
  tag,
  nodes,
  matrix,
  remainder,
  rate,
}: {
  tag: string
  nodes: string[]
  matrix: RouteEnergy
  remainder: number[]
  rate: number
}): string[] {
  const grounded = remainder.map((coefficient) => {
    if (coefficient > MIN_SHUNT_CAPACITANCE) return coefficient
    return 0
  })
  const diagonalGains = nodes.map((): string[] => [])
  const mutual: string[] = []
  for (const [i, node] of nodes.entries()) {
    for (const [j, coefficient] of matrix.entries(i)) {
      const coupling = Math.abs(coefficient)
      if (j <= i || coupling <= MIN_SHUNT_CAPACITANCE) continue
      const other = nodes[j]
      if (node === "0" || other === "0") {
        grounded[i] += coupling
        grounded[j] += coupling
        continue
      }
      const magnitude = spiceCoefficient(rate * coupling)
      diagonalGains[i].push(magnitude)
      diagonalGains[j].push(magnitude)
      let gain = magnitude
      if (coefficient < 0) gain = `-${magnitude}`
      mutual.push(
        `G${tag}S${i}_${j} ${node} 0 ${tag}S${j}c 0 ${gain}`,
        `G${tag}S${j}_${i} ${other} 0 ${tag}S${i}c 0 ${gain}`,
      )
    }
  }
  const lines: string[] = []
  const timeConstant = spiceCoefficient(1 / rate)
  for (const [i, node] of nodes.entries()) {
    if (node === "0") continue
    const capacitance = grounded[i]
    const name = `${tag}S${i}`
    const state = `${name}c`
    const gains = diagonalGains[i]
    if (gains.length > 0) {
      if (capacitance > 0) gains.push(spiceCoefficient(rate * capacitance))
      // Leave the sum in both expressions so another decimal rounding cannot
      // erode the diagonal or give coupled RC states different time constants.
      const sum = gains.join("+")
      lines.push(
        `C${name} ${node} ${state} {${timeConstant}*(${sum})}`,
        `R${name} ${state} 0 {1/(${sum})}`,
      )
      continue
    }
    if (capacitance === 0) continue
    lines.push(
      `C${name} ${node} ${state} ${spiceCoefficient(capacitance)}`,
      `R${name} ${state} 0 ${spiceCoefficient(1 / (rate * capacitance))}`,
    )
  }
  return [...lines, ...mutual]
}
