import {
  type IbisReferenceVoltages,
  resolveIbisReferenceVoltages,
} from "@tscircuit/ibis-to-spice"
import { failReferenceVoltage } from "./fail-reference-voltage"
import type { InspectedPin } from "./inspected-pin"

/** Selected IBIS reference voltages for the pullup, pulldown and clamp tables. */
export type ReferenceVoltages = IbisReferenceVoltages

/** Selected ideal reference voltages, including the vendor's explicit overrides. */
export function referenceVoltages(
  pin: Pick<InspectedPin, "buffer" | "corner">,
): ReferenceVoltages {
  const { buffer } = pin
  try {
    return resolveIbisReferenceVoltages({
      buffer,
      corner: pin.corner ?? "typical",
    })
  } catch (error) {
    failReferenceVoltage({ buffer, error })
  }
}
