import { crossoverPoles, type LossPole, skinCrossover } from "../../extraction"
import type { RouteEnergy } from "../route-energy"
import { conductorSkinShare } from "./conductor-skin-share"
import { MIN_RESISTIVE_COUPLING } from "./min-resistive-coupling"
import { planeLoss } from "./plane-loss"
import { spiceCoefficient } from "./spice-coefficient"

/** Tolerance for checking the diagonally dominant skin loss remainder. */
const SKIN_REMAINDER_TOLERANCE = 1e-12

/** SPICE node names indexed first by loss pole and then by cell. */
type SkinStageNodes = string[][]

/** SPICE lines for skin loss and the count of rows reduced by the passivity cap. */
interface SkinEnergy {
  lines: string[]
  cappedSkinCells: number
}

/**
 * Causal skin loss, Z(s) = diag(a_i (z(s + w_i) - z(w_i))) + (S - diag(a)) z(s), with the unit Foster impedance
 * z(s) = sum(skin s / (s + rate)) ~ sqrt(s/pi). Row i's own share a_i is its conductor-wall Wheeler term (`strip`),
 * shifted by its own crossover w_i = pi (R_dc,i / a_i)^2 (`skinCrossover`), so with the series R_dc it gives
 * sqrt(R_dc^2 + a_i^2 s/pi): DC and the conductor's skin loss are not counted twice. The remainder (plane walls and
 * every mutual term) uses the half-space network or a shared finite-sheet diffusion response. a_i is capped at S_ii - sum_j |S_ij| so
 * the remainder stays diagonally dominant, hence positive semidefinite: both parts are passive and reciprocal.
 * Each a_i stage is a scalar R || L chain from `before` through `stripStages`. Remainder rows without mutual terms
 * are scalar chains through `stages`; coupled rows share one normalized multiport: a series VCCS carries
 * I = x / sqrt(Mii), the auxiliary KCL is sum_j Mn_ij u_j = V / sqrt(Mii), and a grounded unit Foster stage
 * sequence gives u = z(s) x. Returns how many rows had their own share reduced by the cap.
 */
export function skinEnergy({
  cellTimes,
  tag,
  before,
  stripStages,
  stages,
  matrix,
  poles,
  dc,
  strip,
}: {
  cellTimes?: readonly (number | undefined)[]
  tag: string
  before: string[]
  stripStages: SkinStageNodes
  stages: SkinStageNodes
  matrix: RouteEnergy
  poles: LossPole[]
  dc: number[]
  strip: number[]
}): SkinEnergy {
  const lines: string[] = []
  const after = stages.at(-1)!
  const top = Math.max(...poles.map((pole) => pole.skin))
  const terms = before.map((_, i) =>
    matrix.entries(i).filter(([j, coefficient]) => {
      return j !== i && Math.abs(coefficient) * top >= MIN_RESISTIVE_COUPLING
    }),
  )
  const couplingPerRow = terms.map((row) =>
    row.reduce((sum, [, coefficient]) => sum + Math.abs(coefficient), 0),
  )
  const own = before.map((_, i) =>
    conductorSkinShare({
      strip: strip[i],
      diagonal: matrix.rows[i].get(i) ?? 0,
      coupling: couplingPerRow[i],
    }),
  )
  const rest = own.map(
    (coefficient, i) => (matrix.rows[i].get(i) ?? 0) - coefficient,
  )
  for (const [i, coefficient] of rest.entries()) {
    if (coefficient < couplingPerRow[i] * (1 - SKIN_REMAINDER_TOLERANCE)) {
      throw new Error(
        "Skin loss remainder must stay diagonally dominant (passive)",
      )
    }
  }
  // A row with no remainder ends its own chain at `after`.
  // A row with no own share starts the remainder chain at `before`.
  const middle = before.map((node, i) => {
    if (!(own[i] > 0)) return node
    if (rest[i] > 0 || terms[i].length) return stripStages.at(-1)![i]
    return after[i]
  })
  const cache = new Map<number, LossPole[]>()
  const shifted = own.map((coefficient, i) => {
    const shift = skinCrossover({
      dcResistance: dc[i],
      skinResistance: coefficient,
    })
    const prior = cache.get(shift)
    if (prior) return prior
    const stagesForShift = crossoverPoles({ poles, shift })
    cache.set(shift, stagesForShift)
    return stagesForShift
  })
  const count = shifted.reduce((size, row) => Math.max(size, row.length), 0)
  const nodes = stripStages.slice(0, -1)
  while (nodes.length < count - 1)
    nodes.push(before.map((_, i) => `${tag}rough${nodes.length}_${i}`))
  for (let p = 0; p < count; p++) {
    for (const kind of ["RQ", "LQ"] as const) {
      for (let i = 0; i < before.length; i++) {
        if (!(own[i] > 0) || p >= shifted[i].length) continue
        const resistance = own[i] * shifted[i][p].skin
        let end = middle[i]
        if (p < shifted[i].length - 1) end = nodes[p][i]
        let start = before[i]
        if (p > 0) start = nodes[p - 1][i]
        let coefficient = resistance
        if (kind === "LQ") coefficient /= shifted[i][p].rate
        lines.push(
          `${kind[0]}${tag}${kind[1]}${p < poles.length ? p : `rough${p}_`}${i} ${start} ${end} ${spiceCoefficient(coefficient)}`,
        )
      }
    }
  }
  for (let p = 0; p < poles.length; p++) {
    for (const kind of ["RS", "LP"] as const) {
      for (let i = 0; i < before.length; i++) {
        if (terms[i].length || (!(rest[i] > 0) && own[i] > 0)) continue
        const tau = cellTimes?.[i]
        if (tau && rest[i] > 0) {
          if (p === 0 && kind === "RS")
            lines.push(
              ...planeLoss({
                tag: `${tag}P${i}`,
                start: middle[i],
                end: after[i],
                scale: rest[i],
                tau,
                poles,
              }),
            )
          continue
        }
        let coefficient = rest[i] * poles[p].skin
        if (kind === "LP") coefficient /= poles[p].rate
        let start = middle[i]
        if (p > 0) start = stages[p - 1][i]
        lines.push(
          `${kind[0]}${tag}${kind[1]}${p}${i} ${start} ${stages[p][i]} ${spiceCoefficient(coefficient)}`,
        )
      }
    }
  }
  for (let i = 0; i < before.length; i++) {
    if (!terms[i].length) continue
    const self = rest[i]
    const scale = 1 / Math.sqrt(self)
    const x = `${tag}Sx${i}`
    lines.push(
      `G${tag}SI${i} ${middle[i]} ${after[i]} ${x} 0 ${spiceCoefficient(scale)}`,
      `G${tag}SV${i} ${x} 0 ${middle[i]} ${after[i]} ${spiceCoefficient(-scale)}`,
      `G${tag}SF${i} 0 ${tag}Su${i} ${x} 0 1`,
      `G${tag}S${i}_${i} ${x} 0 ${tag}Su${i} 0 1`,
    )
    for (const [j, mutual] of terms[i]) {
      const normalized = mutual / Math.sqrt(self * rest[j])
      lines.push(
        `G${tag}S${i}_${j} ${x} 0 ${tag}Su${j} 0 ${spiceCoefficient(normalized)}`,
      )
    }
    const tau = cellTimes?.[i]
    if (tau) {
      lines.push(
        ...planeLoss({
          tag: `${tag}P${i}`,
          start: `${tag}Su${i}`,
          end: "0",
          scale: 1,
          tau,
          poles,
        }),
      )
      continue
    }
    for (const [p, pole] of poles.entries()) {
      let node = `${tag}Su${i}`
      if (p > 0) node = `${tag}F${p - 1}_${i}`
      let next = "0"
      if (p < poles.length - 1) next = `${tag}F${p}_${i}`
      lines.push(
        `R${tag}F${p}_${i} ${node} ${next} ${spiceCoefficient(pole.skin)}`,
        `L${tag}F${p}_${i} ${node} ${next} ${spiceCoefficient(pole.skin / pole.rate)}`,
      )
    }
  }
  return {
    lines,
    cappedSkinCells: own.filter((coefficient, i) => coefficient < strip[i])
      .length,
  }
}
