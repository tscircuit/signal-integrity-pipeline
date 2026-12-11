import type { Polygon as BoardPolygon, Box, Segment } from "@flatten-js/core"
import type { Polygon } from "graphics-debug"

/** A name anchored to a board feature. */
type PlanLabel = {
  text: string
  color: string
  anchor: Box
} & (
  | { kind: "pin" | "part" }
  | { kind: "pour"; outline: BoardPolygon; legend: string }
)

/** A labeled polygon and its projected board bounds. */
interface BoardMark {
  polygon: Polygon
  bounds: Box
}

/** Board marks and copper strokes that labels must avoid. */
interface LabelObstacles {
  marks: { polygon: Polygon; bounds: Box }[]
  bodies: Box[]
  obstacles: Box[]
  strokes: { segment: Segment; clearanceMm: number }[]
}

/** Marks and strokes that a label may not cover. */
type LabelClearance = Pick<LabelObstacles, "obstacles" | "strokes">

export type { PlanLabel, LabelClearance, BoardMark, LabelObstacles }
