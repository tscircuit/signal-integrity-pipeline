import type { TraceWire } from "./copper-geometry-types"

/** Discard zero-length chords after simplification. */
const MIN_CHORD_LENGTH_MM = 1e-9

interface WireRun {
  points: TraceWire["startPoint"][]
  physicalWires: TraceWire[]
  toleranceMm: number
}

export { type WireRun, MIN_CHORD_LENGTH_MM }
