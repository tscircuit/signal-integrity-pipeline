import { SKIN_RESISTANCE_PRECISION } from "./route-ladder-steps-shared"

/** The Wheeler wall recession amplifies rounding noise before the network is assembled. */
export function skinResistanceForDeck(resistance: number): number {
  return Number(resistance.toPrecision(SKIN_RESISTANCE_PRECISION))
}
