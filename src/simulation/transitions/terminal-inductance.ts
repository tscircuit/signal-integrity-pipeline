import log from "@stdlib/math/base/special/ln/lib/index.js"
import type { CopperPoint } from "../../board"
import { type Matrix, validateMatrix } from "../../extraction"
import { hypotenuse } from "../../kernel"
import { MM_PER_METRE, POST_INDUCTANCE_PER_MM } from "./barrel-constants"

/** Filament-inductance scale in henries per millimetre. */
const FILAMENT_INDUCTANCE_PER_MM = 0.1e-9

/** Constant term of Grover's rectangular post self-inductance approximation. */
const RECTANGULAR_POST_OFFSET = 0.5

/** Cross-section correction in Grover's rectangular post self-inductance approximation. */
const RECTANGULAR_POST_CORRECTION = 0.2235

/** Per-end external L for explicit, equal-height vertical local-return posts (mm, H/m).
 * The PEC image doubles post length. Subtract the finite horizontal-loop end deficit
 * and the line length to the post centre. Grover's rectangular-bar self approximation
 * and the exact parallel-filament mutual introduce no fitted waveform constants.
 * This is not a BGA package model: ordinary pads and already modelled vias must not use it.
 */
export function terminalInductance({
  height,
  width,
  depth,
  positions,
  perLength,
}: {
  height: number
  width: number
  depth: number
  positions: CopperPoint[]
  perLength: Matrix
}): Matrix {
  const validDimensions = [height, width, depth].every(
    (value) => Number.isFinite(value) && value > 0,
  )
  const validPositions = positions.every(
    (point) => point.length === 2 && point.every(Number.isFinite),
  )
  if (!validDimensions || !positions.length || !validPositions) {
    throw new Error(
      "Vertical terminal dimensions and positions must be finite and positive",
    )
  }
  if (perLength.length !== positions.length)
    throw new Error("Terminal and line matrix dimensions disagree")
  validateMatrix({
    a: perLength,
    name: "Terminal line L",
  })
  const matrix = positions.map((point, i) =>
    positions.map((other, j) => {
      const spacing = hypotenuse(point[0] - other[0], point[1] - other[1])
      if (i !== j && spacing < width)
        throw new Error("Vertical terminal posts overlap")
      const image = 2 * height
      const deficit =
        FILAMENT_INDUCTANCE_PER_MM * (hypotenuse(spacing, image) - spacing)
      if (i === j) {
        const self =
          POST_INDUCTANCE_PER_MM *
          height *
          (log((2 * image) / (width + depth)) +
            RECTANGULAR_POST_OFFSET +
            (RECTANGULAR_POST_CORRECTION * (width + depth)) / image)
        return self - deficit - (perLength[i][j] * depth) / (2 * MM_PER_METRE)
      }
      const mutual =
        FILAMENT_INDUCTANCE_PER_MM *
        (image * Math.asinh(image / spacing) -
          hypotenuse(image, spacing) +
          spacing)
      return mutual - deficit - (perLength[i][j] * depth) / (2 * MM_PER_METRE)
    }),
  )
  return validateMatrix({
    a: matrix,
    name: "Vertical terminal L",
  }).matrix
}
