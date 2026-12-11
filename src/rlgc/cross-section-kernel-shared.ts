import type { BoundaryPanel } from "./cross-section-types"

/** Four-point Gauss–Legendre nodes and weights on the interval [-1, 1]. */
const quadrature = [
  [-0.8611363115940526, 0.3478548451374538],
  [-0.3399810435848563, 0.6521451548625461],
  [0.3399810435848563, 0.6521451548625461],
  [0.8611363115940526, 0.3478548451374538],
]

/** Cross-product tolerance for deciding whether the panel directions are parallel. */
const PARALLEL_TOLERANCE = 1e-14

/** Length ratio and separation limits for the analytic parallel-panel integral. */
const MAX_PARALLEL_LENGTH_RATIO = 30

/** Separation in units of the longer panel length. */
const MAX_PARALLEL_SEPARATION = 3

/** The coplanar limit of the across-panel field is zero. */
const COPLANAR_TOLERANCE = 1e-15

/** Two-plane interactions at greater horizontal separation than this have negligible weight. */
const MAX_SEPARATION_IN_PLANE_HEIGHTS = 200

/** Keep the analytic singularity correction within this many combined panel lengths. */
const NEAR_PANEL_LENGTHS = 2

/** Integrated log singularity across a panel's own length. */
const SELF_LOG_INTEGRAL = 1.5

/** Target and source panels for the kernel interaction. */
interface PanelPair {
  targetPanel: BoundaryPanel
  sourcePanel: BoundaryPanel
}

/** Quadrature terms that depend on only one panel in a two-plane region. */
interface PanelQuadraturePoint {
  doubleOffsetXMm: number
  zMm: number
  sine: number
  weight: number
}

/** A panel and the samples shared by all its two-plane interactions. */
interface SampledPanel {
  panel: BoundaryPanel
  points: PanelQuadraturePoint[]
}

export {
  type PanelPair,
  PARALLEL_TOLERANCE,
  MAX_PARALLEL_LENGTH_RATIO,
  MAX_PARALLEL_SEPARATION,
  quadrature,
  COPLANAR_TOLERANCE,
  SELF_LOG_INTEGRAL,
  type SampledPanel,
  MAX_SEPARATION_IN_PLANE_HEIGHTS,
  NEAR_PANEL_LENGTHS,
  type PanelQuadraturePoint,
}
