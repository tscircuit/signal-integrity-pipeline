import { LAYER_POSITION_SCALE } from "./stackup-shared"

/** Rounds a layer position in millimetres to the stackup precision. */
export const roundLayerPosition = (value: number): number =>
  Math.round(value * LAYER_POSITION_SCALE) / LAYER_POSITION_SCALE
