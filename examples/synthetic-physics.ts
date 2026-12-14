/** Synthetic regression inputs, not vendor measurements or a fabrication preset. */
export const syntheticPhysics = {
  // Declared regression budget for the historical thinned decks.
  ibisSwitchingCoefficientTolerance: 0.001,
  ibisCorner: "typical",
  supplyImpedance: "ideal",
  materials: {
    copperConductivitySm: 58_000_000,
    copperRoughnessRmsUm: 0,
    maskThicknessMm: 0.02,
    maskRelativePermittivity: 3.3,
    maskLossTangent: 0.025,
    permittivityFrequencyHz: 1e9,
    laminateLossTangent: 0.02,
  },
} as const
