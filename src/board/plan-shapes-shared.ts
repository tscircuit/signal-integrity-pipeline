import type { Point } from "graphics-debug"

/** Sample even short arcs at multiple vertices. */
const MIN_ARC_SAMPLES = 4

/** Draw curved boundaries with this many vertices per radian. */
const ARC_SAMPLES_PER_RADIAN = 6

/** Outer polygon outlines for separate copper islands. */
type FacePolygons = Point[][]

export { MIN_ARC_SAMPLES, ARC_SAMPLES_PER_RADIAN, type FacePolygons }
