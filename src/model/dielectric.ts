/** Laminate loss and planar soldermask properties. */
export interface Dielectric {
  /** RMS foil roughness in micrometres. Use zero for smooth copper. */
  readonly copperRoughnessRmsUm: number
  /** Uniform foil conductivity, also used for plated barrels. */
  readonly copperConductivitySm: number
  readonly maskThicknessMm: number
  readonly maskRelativePermittivity: number
  readonly maskLossTangent: number
  /** Frequency in hertz for the declared laminate and mask permittivities. */
  readonly permittivityFrequencyHz: number
  readonly laminateLossTangent: number
}
