import type { CrossSection, Rlgc } from "../model"

/** A rectangular conductor in the cross-section. */
export type CrossSectionConductor = CrossSection["conductors"][number]

/** An infinite equipotential reference surface. */
export type CrossSectionPlane = CrossSection["planes"][number]

/** A horizontally infinite dielectric layer, including planar soldermask. */
export type CrossSectionDielectricLayer =
  CrossSection["dielectricLayers"][number]

/** Fixed, bounded discretization; increase panel count and interface extent independently to check convergence. */
export interface CrossSectionOptions {
  panelsPerEdge?: number
  /** Padding beyond the conductor projections, in cross-section spans or in plane spacings / π for stripline. */
  interfaceExtent?: number
  recessionFraction?: number
}
/** Per-unit-length matrices in SI units, indexed by conductor id. */
export type RlgcMatrices = Rlgc["crossSectionSolutions"][number]["rlgcMatrices"]

/** Vacuum permittivity in farads per meter. */
export const VACUUM_PERMITTIVITY_F_PER_M = 8.8541878128e-12
/** Vacuum permeability in henries per meter. */
export const VACUUM_PERMEABILITY_H_PER_M = 1.25663706212e-6
/** A constant-charge boundary element, carrying total equivalent charge divided by epsilon0. */
export interface BoundaryPanel {
  centerXMm: number
  centerZMm: number
  tangentX: number
  tangentZ: number
  lengthMm: number
  conductorIndex: number
  relativePermittivity: number
  lossTangent: number
  permittivityContrast: number
  contrastLossDerivative: number
}
/** One region above a lower plane and, optionally, below an upper plane, with local z coordinates. */
export interface FieldRegion {
  conductors: CrossSectionConductor[]
  dielectricLayers: CrossSectionDielectricLayer[]
  planeSpacingMm: number
  lowerPlaneConductivitySm: number
  upperPlaneConductivitySm: number
}

/** Discretize one region with or without its dielectric layers. */
export interface RegionMeshInput {
  region: FieldRegion
  panelsPerEdge: number
  interfaceExtent: number
  isVacuum?: boolean
  includeDielectricLoss?: boolean
  facePanelCounts?: number[]
}

/** Wheeler normalization only. Displacements scale by sqrt(reference / actual), cancelling this value in the gradient. */
export const referenceConductivitySm = 58_000_000
