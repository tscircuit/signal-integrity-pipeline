import type { FieldRegion } from "../../src/rlgc/cross-section-types"

/** Trace centre x and bottom z, in mm, of 31 routed DDR3 traces that cross one
 * cut between two reference planes of an eight-layer board. */
const TRACES_MM: readonly (readonly [number, number])[] = [
  [0, 0.468],
  [0, 0.636],
  [0.4715, 0.468],
  [0.6667, 0.1528],
  [0.7061, 0.468],
  [0.7155, 0.636],
  [0.9401, 0.468],
  [0.9495, 0.636],
  [1.1484, 0.1528],
  [1.1906, 0.636],
  [1.3824, 0.1528],
  [1.4086, 0.468],
  [1.4246, 0.636],
  [1.6658, 0.636],
  [1.8641, 0.1528],
  [1.8772, 0.468],
  [1.8998, 0.636],
  [2.1117, 0.468],
  [2.5803, 0.468],
  [2.5934, 0.1528],
  [2.85, 0.636],
  [3.0489, 0.468],
  [3.0751, 0.1528],
  [3.2829, 0.468],
  [3.3091, 0.1528],
  [3.3251, 0.636],
  [3.5174, 0.468],
  [3.7514, 0.468],
  [3.7908, 0.1528],
  [3.8002, 0.636],
  [3.986, 0.468],
]

/** Bottom z, thickness, permittivity and loss tangent of the laminate between
 * the two reference planes. */
const LAYERS: readonly (readonly [number, number, number, number])[] = [
  [0, 0.0764, 3.91, 0.02],
  [0.0764, 0.0764, 3.91, 0.02],
  [0.1528, 0.0152, 3.91, 0.02],
  [0.168, 0.3, 4.41, 0.02],
  [0.468, 0.0152, 3.91, 0.02],
  [0.4832, 0.0764, 3.91, 0.02],
  [0.5596, 0.0764, 3.91, 0.02],
  [0.636, 0.0152, 3.91, 0.02],
  [0.6512, 0.3, 4.41, 0.02],
  [0.9512, 0.0152, 4.16, 0.02],
  [0.9664, 0.1164, 4.16, 0.02],
]

/** A dense cut through a routed DDR3 interface, where the traces split every
 * dielectric interface into many short spans. */
export const ddrDenseRegion: FieldRegion = {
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
  planeSpacingMm: 1.0828,
  lowerPlaneConductivitySm: 58000000,
  upperPlaneConductivitySm: 58000000,
}
