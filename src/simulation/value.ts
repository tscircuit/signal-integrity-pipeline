import { finite } from "./finite"
import {
  type ElectricalValue,
  SPICE_SIGNIFICANT_DIGITS,
} from "./netlist-shared"

/** Checks an electrical input and formats it for the deck. */
export function value(options: ElectricalValue): string {
  return Number(
    finite(options).toPrecision(SPICE_SIGNIFICANT_DIGITS),
  ).toString()
}
