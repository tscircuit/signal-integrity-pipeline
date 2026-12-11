import { multiply } from "../extraction"
import { type Matrix, symmetrize } from "../kernel"

/** Apply the same current projection to both axes and remove rounding asymmetry. */
export function projectMatrix({
  matrix,
  conductorCurrents,
  transposedCurrents,
}: {
  matrix: readonly (readonly number[])[]
  conductorCurrents: Matrix
  transposedCurrents: Matrix
}): Matrix {
  return symmetrize(
    multiply({
      a: transposedCurrents,
      b: multiply({ a: matrix, b: conductorCurrents }),
    }),
  )
}
