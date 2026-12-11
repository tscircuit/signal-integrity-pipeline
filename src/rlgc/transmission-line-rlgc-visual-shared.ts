import type { GraphicsObject } from "graphics-debug"

/** One polygon marking a slice on the board. */
type SliceMarker = NonNullable<GraphicsObject["polygons"]>[number]

/** Smooth the coupling arc with equally spaced segments. */
const COUPLING_ARC_SEGMENTS = 16

export { type SliceMarker, COUPLING_ARC_SEGMENTS }
