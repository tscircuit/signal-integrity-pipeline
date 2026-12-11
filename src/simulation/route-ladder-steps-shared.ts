import type { CopperPoint, TraceWire } from "../board"

/** Significant digits kept from the field-derived skin resistance. */
const SKIN_RESISTANCE_PRECISION = 9

/** Tolerance for finding the arc cell that contains a point (mm). */
const CELL_POSITION_TOLERANCE = 1e-7

/** Millimetres in one metre. */
const MM_PER_METRE = 1000

interface ArcCell {
  start: number
  end: number
  before: string
  after: string
}

interface ArcWire {
  offset: number
  length: number
  cells: number[]
  sign: number
}

/** A wire and the board coordinates of a point on its route arc. */
type ArcPoint = {
  wire: TraceWire
  position: Readonly<CopperPoint>
}

export {
  SKIN_RESISTANCE_PRECISION,
  type ArcCell,
  MM_PER_METRE,
  type ArcWire,
  type ArcPoint,
  CELL_POSITION_TOLERANCE,
}
