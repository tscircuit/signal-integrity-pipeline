import type { FieldRegion } from "../../src/rlgc/cross-section-types"

/** Trace centre x and bottom z, in mm, of one routed DDR3 data byte: DQ, DM and
 * the strobe pair on three inner layers of an eight-layer board. */
const TRACES_MM: readonly (readonly [number, number])[] = [
  [0, 0.5996],
  [0.0393, 0.9148],
  [0.0488, 1.0828],
  [0.234, 0.5996],
  [0.2733, 0.9148],
  [0.2828, 1.0828],
  [0.4817, 0.5996],
  [0.5239, 1.0828],
  [0.7157, 0.5996],
  [0.7419, 0.9148],
  [0.7579, 1.0828],
  [0.999, 1.0828],
  [1.1973, 0.5996],
  [1.2104, 0.9148],
  [1.233, 1.0828],
  [1.445, 0.9148],
]

/** Bottom z, thickness, permittivity and loss tangent of the laminate between
 * the two reference planes. */
const LAYERS: readonly (readonly [number, number, number, number])[] = [
  [0, 0.1164, 4.16, 0.02],
  [0.1164, 0.0152, 4.16, 0.02],
  [0.1316, 0.3, 4.41, 0.02],
  [0.4316, 0.0152, 3.91, 0.02],
  [0.4468, 0.0764, 3.91, 0.02],
  [0.5232, 0.0764, 3.91, 0.02],
  [0.5996, 0.0152, 3.91, 0.02],
  [0.6148, 0.3, 4.41, 0.02],
  [0.9148, 0.0152, 3.91, 0.02],
  [0.93, 0.0764, 3.91, 0.02],
  [1.0064, 0.0764, 3.91, 0.02],
  [1.0828, 0.0152, 3.91, 0.02],
  [1.098, 0.3, 4.41, 0.02],
  [1.398, 0.0152, 4.16, 0.02],
  [1.4132, 0.1164, 4.16, 0.02],
]

/** The region between two reference planes that a DDR3 data byte's traces
 * share, as extracted from a routed board. */
export const ddrByteRegion: FieldRegion = {
  conductors: TRACES_MM.map(([xMm, zMm], index) => ({
    conductorId: `${index}`,
    xMm,
    zMm,
    widthMm: 0.0975,
    thicknessMm: 0.0152,
    conductivitySm: 58000000,
  })),
  dielectricLayers: LAYERS.map(
    ([zMm, thicknessMm, relativePermittivity, lossTangent]) => ({
      zMm,
      thicknessMm,
      relativePermittivity,
      lossTangent,
    }),
  ),
  planeSpacingMm: 1.5296,
  lowerPlaneConductivitySm: 58000000,
  upperPlaneConductivitySm: 58000000,
}
