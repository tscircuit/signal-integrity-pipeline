import type { LayerRef } from "circuit-json"
import type { Point } from "graphics-debug"

/** A run of copper sharing a layer and width. */
interface PlanWire {
  points: Point[]
  strokeWidthMm: number
  layer: LayerRef
}

/** Out-of-scope, nearby rail, nearby signal and selected copper have distinct styling. */
interface PlanCopperStyle {
  strokeColor: string
  label: string
  layer: string
  zIndex: number
  strokeDash?: string
}

/** Space path arrowheads and suppress them on traces shorter than a glyph. */
const PATH_CHEVRON_SPACING = 8

const MIN_PATH_CHEVRON_LENGTH = 5

export {
  type PlanWire,
  type PlanCopperStyle,
  PATH_CHEVRON_SPACING,
  MIN_PATH_CHEVRON_LENGTH,
}
