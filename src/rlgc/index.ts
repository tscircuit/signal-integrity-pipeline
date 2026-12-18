/** Calculates per-unit-length electrical matrices from 2D cross-sections. */

export { calculateCapacitanceMatrix } from "./calculate-capacitance-matrix"
export {
  type CrossSectionConductor,
  type CrossSectionDielectricLayer,
  type CrossSectionOptions,
  type CrossSectionPlane,
  calculateRlgc,
  type RlgcMatrices,
} from "./cross-section"
export { quadrature } from "./cross-section-kernel-shared"
export { calculateMatrixInverse } from "./cross-section-matrix"
export { laminateLayers } from "./laminate-layers"
export { TransmissionLineRlgcSolver } from "./transmission-line-rlgc"
export type { SolvedWireSection } from "./transmission-line-rlgc-types"
export { buildCrossSection } from "./wire-cross-section"
