import type { RouteEnergy } from "../route-energy"
import {
  MIN_MODAL_CAPACITANCE,
  MIN_MODAL_WEIGHT,
  NEGATIVE_ENERGY_TOLERANCE,
} from "./shunt-energy-shared"
import { spiceCoefficient } from "./spice-coefficient"

/** LDL energy factors realize a PSD dielectric-loss matrix even when it is not a Maxwell matrix. */
export function modalShunt({
  tag,
  nodes,
  matrix,
  rate,
}: {
  tag: string
  nodes: string[]
  matrix: RouteEnergy
  rate?: number
}): string[] {
  const lines: string[] = []
  const residual = matrix.rows.map((row) =>
    nodes.map((_, j) => row.get(j) ?? 0),
  )
  for (let mode = 0; mode < nodes.length; mode++) {
    const capacitance = residual[mode][mode]
    if (capacitance < -NEGATIVE_ENERGY_TOLERANCE)
      throw new Error(`${tag}: negative energy pivot`)
    if (capacitance <= MIN_MODAL_CAPACITANCE) continue
    const weights = residual.map((row, i) => {
      if (i < mode) return 0
      return row[mode] / capacitance
    })
    const expression = weights
      .flatMap((weight, i) => {
        if (nodes[i] === "0" || Math.abs(weight) < MIN_MODAL_WEIGHT) return []
        return [`${spiceCoefficient(weight)}*v(${nodes[i]})`]
      })
      .join("+")
    if (expression) {
      const name = `${tag}M${mode}`
      let end = "0"
      if (rate) end = `${name}c`
      lines.push(
        `E${name} ${name}a 0 value={${expression}}`,
        `V${name} ${name}a ${name}b 0`,
        `C${name} ${name}b ${end} ${spiceCoefficient(capacitance)}`,
      )
      if (rate)
        lines.push(
          `R${name} ${name}c 0 ${spiceCoefficient(1 / (rate * capacitance))}`,
        )
      for (const [i, weight] of weights.entries()) {
        if (nodes[i] === "0" || !(Math.abs(weight) >= MIN_MODAL_WEIGHT))
          continue
        lines.push(
          `F${name}_${i} ${nodes[i]} 0 V${name} ${spiceCoefficient(weight)}`,
        )
      }
    }
    for (let i = mode + 1; i < nodes.length; i++) {
      for (let j = mode + 1; j < nodes.length; j++) {
        residual[i][j] -= capacitance * weights[i] * weights[j]
      }
    }
  }
  return lines
}
