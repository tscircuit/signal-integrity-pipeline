/** Laminate loss and planar soldermask properties. */
export interface Dielectric {
  /** RMS foil roughness in micrometres. Omit for smooth copper. */
  readonly copperRoughnessRmsUm?: number
  readonly maskThicknessMm: number
  readonly maskRelativePermittivity: number
  readonly maskLossTangent: number
  readonly laminateLossTangent: number
}
