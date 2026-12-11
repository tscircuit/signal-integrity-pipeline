import type { RouteEnergy } from "../route-energy"
import { dielectricShunt } from "./dielectric-shunt"
import { modalShunt } from "./modal-shunt"
import {
  MIN_SHUNT_CAPACITANCE,
  NEGATIVE_ENERGY_TOLERANCE,
} from "./shunt-energy-shared"
import { spiceCoefficient } from "./spice-coefficient"

/** Sparse realization for symmetric diagonally dominant energy matrices, including positive mutual entries. */
export function shuntEnergy({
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
  const remainder = matrix.rows.map((row, i) => {
    const self = row.get(i) ?? 0
    const coupling = matrix.entries(i).reduce((total, [j, coefficient]) => {
      if (i === j) return total
      return total + Math.abs(coefficient)
    }, 0)
    return self - coupling
  })
  if (
    remainder.some((coefficient) => coefficient < -NEGATIVE_ENERGY_TOLERANCE)
  ) {
    return modalShunt({ tag, nodes, matrix, rate })
  }
  if (rate) return dielectricShunt({ tag, nodes, matrix, remainder, rate })
  const terms: {
    a: string
    b: string
    c: number
    sum: boolean
  }[] = nodes.map((node, i) => ({
    a: node,
    b: "0",
    c: Math.max(0, remainder[i]),
    sum: false,
  }))
  for (let i = 0; i < nodes.length; i++) {
    for (const [j, coefficient] of matrix.entries(i)) {
      if (j <= i || !(Math.abs(coefficient) > MIN_SHUNT_CAPACITANCE)) continue
      terms.push({
        a: nodes[i],
        b: nodes[j],
        c: Math.abs(coefficient),
        sum: coefficient > 0,
      })
    }
  }
  for (const [i, term] of terms.entries()) {
    if (term.c <= MIN_SHUNT_CAPACITANCE || (!term.sum && term.a === term.b))
      continue
    const name = `${tag}S${i}`
    let reference = term.b
    let node = term.a
    if (term.sum) {
      reference = "0"
      node = `${name}b`
      lines.push(
        `E${name} ${name}a ${term.a} ${term.b} 0 1`,
        `V${name} ${name}a ${name}b 0`,
      )
    }
    lines.push(`C${name} ${node} ${reference} ${spiceCoefficient(term.c)}`)
    if (term.sum) lines.push(`F${name}b ${term.b} 0 V${name} 1`)
  }
  return lines
}
