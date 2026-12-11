import type { PlanLine, PlanPolygon } from "./plan-visual-types"

/** The lines and symbols for ideal, series and fault connections. */
interface PlanOverlays {
  lines: PlanLine[]
  polygons: PlanPolygon[]
}

export type { PlanOverlays }
