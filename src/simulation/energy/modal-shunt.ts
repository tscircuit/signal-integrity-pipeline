import { fail } from "../diagnostics"
import type { RouteEnergy } from "../route-energy"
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
    if (!Number.isFinite(capacitance) || capacitance < 0)
      fail("electrical_input", `${tag}: invalid energy pivot at mode ${mode}`)
    if (capacitance === 0) {
      // A passive matrix with zero self energy must have zero mutual energy.
      if (residual.some((row, i) => i > mode && row[mode] !== 0))
        fail(
          "electrical_input",
          `${tag}: coupled zero energy pivot at mode ${mode}`,
        )
      continue
    }
    const weights = residual.map((row, i) => {
      if (i < mode) return 0
      return row[mode] / capacitance
    })
    const expression = weights
      .flatMap((weight, i) => {
        if (nodes[i] === "0" || weight === 0) return []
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
        if (nodes[i] === "0" || weight === 0) continue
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
