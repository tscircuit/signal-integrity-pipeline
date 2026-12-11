import type { CopperPoint as Point } from "./types"

/** A ring's edges bucketed into horizontal bands by y extent. */
interface RingIndex {
  bandHeight: number
  /** Indices i of edges (ring[i], ring[i - 1]) whose y extent touches each band. */
  bands: number[][]
}

/** Edges per band on average; small rings keep a single band. */
const EDGES_PER_BAND = 8

const ringIndices = new WeakMap<readonly Readonly<Point>[], RingIndex>()

export { type RingIndex, ringIndices, EDGES_PER_BAND }
