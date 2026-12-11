import type { PlanVisualDiagnostic } from "./plan-visual-types"

/** One centered line of the plan header. */
export interface PlanHeaderRow {
  text: string
  color?: string
}

/** Data needed to frame the header, independent of the copper drawing. */
interface PlanHeaderScene {
  title: string
  diagnostic?: PlanVisualDiagnostic
  rows: readonly PlanHeaderRow[]
}

/** Readable scale-bar lengths in millimetres. */
const SCALE_LENGTHS_MM = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100]

/** A wrapped header row with its font size and optional hover diagnostic. */
interface SizedHeaderRow extends PlanHeaderRow {
  fontSizeMm: number
  label?: string
}

export { SCALE_LENGTHS_MM, type PlanHeaderScene, type SizedHeaderRow }
