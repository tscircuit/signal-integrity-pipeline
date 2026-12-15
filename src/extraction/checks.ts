import { fail } from "./diagnostics"
import { type Matrix, sum, symmetrize } from "./linalg"
import { reciprocityResidual } from "./reciprocity-residual"

/** The symmetrized matrix, measured reciprocity mismatch and Cholesky factor. */
export interface MatrixCheck {
  matrix: Matrix
  reciprocityResidual: number
  cholesky: Matrix
}

/**
 * Rejects a matrix that is not finite, square, reciprocal within tolerance and positive definite; returns
 * its symmetric part and Cholesky factor as proof.
 */
export function validateMatrix({
  a,
  name,
  tolerance = 0,
}: {
  a: Matrix
  name: string
  tolerance?: number
}): MatrixCheck {
  const n = a.length
  const residual = reciprocityResidual({ a, name })
  if (!Number.isFinite(tolerance) || tolerance < 0)
    fail("reciprocity", `${name}: invalid reciprocity tolerance`)
  if (residual > tolerance)
    fail("reciprocity", `${name}: residual ${residual} > ${tolerance}`)
  const m = symmetrize(a)
  const l: Matrix = m.map(() => Array(n).fill(0))
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= i; j++) {
      const v = m[i][j] - sum(l[i].slice(0, j).map((x, k) => x * l[j][k]))
      if (i !== j) {
        l[i][j] = v / l[j][j]
        continue
      }
      if (!Number.isFinite(v) || v <= 0)
        fail("passivity", `${name}: nonpositive Cholesky pivot ${v}`)
      l[i][j] = Math.sqrt(v)
    }
  return { matrix: m, reciprocityResidual: residual, cholesky: l }
}
