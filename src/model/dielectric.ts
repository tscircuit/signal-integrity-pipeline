/** Laminate loss and planar soldermask properties. */
export interface Dielectric {
  /** RMS foil roughness in micrometres. Use zero for smooth copper. */
  readonly copperRoughnessRmsUm: number
  /** Conductivity of plated barrels and foils without a per-layer declaration. */
  readonly copperConductivitySm: number
  readonly maskThicknessMm: number
  readonly maskRelativePermittivity: number
  readonly maskLossTangent: number
  readonly laminateLossTangent: number
}
