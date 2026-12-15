import { multiply, transpose, validateMatrix } from "../../extraction"
import type { Matrix } from "../../kernel"
import { calculateMatrixInverse } from "../../rlgc"
import { postCurrents } from "./post-currents"

/** Project the magnetic energy onto the computed current patterns before reading port currents. */
export function postResponse({
  rows,
  stride,
  signals,
}: {
  rows: Float64Array[]
  stride: number
  signals: number
}): Matrix {
  const solves = Array.from({ length: signals }, (_, port) =>
    postCurrents({ rows, stride, port }),
  )
  if (signals === 1) {
    // Retain the scalar stationary energy 2 b·x − x·Kx = b·x + x·residual.
    const [{ current, residual, totals }] = solves
    const correction = current.reduce((s, x, i) => s + x * residual[i], 0)
    const scale = (totals[0] + correction) / totals[0]
    return [totals.map((x) => scale * x)]
  }
  // E_ij = x_i·Kx_j = x_i·(b_j − r_j). Each pattern has zero net
  // current, so the common potential in b_j contributes nothing.
  const energy = solves.map(({ current, totals }) =>
    solves.map(
      ({ residual }, j) =>
        totals[j] - current.reduce((s, x, k) => s + x * residual[k], 0),
    ),
  )
  const { matrix } = validateMatrix({
    a: energy,
    name: "via field energy",
    tolerance: Math.sqrt(Number.EPSILON),
  })
  // A holds post totals by excitation, B its signal columns. The
  // restricted field equations are E c = B v for applied voltages v.
  const a = solves.map(({ totals }) => totals)
  const b = a.map((row) => row.slice(0, signals))
  const weights = multiply({ a: calculateMatrixInverse(matrix), b })
  return multiply({ a: transpose(weights), b: a })
}
