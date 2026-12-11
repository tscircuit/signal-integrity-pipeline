import { fail } from "./diagnostics"
import type { ElectricalValue } from "./netlist-shared"

/** Rejects any input that is not finite and, when required, positive. */
export function finite({
  input,
  label,
  positive = false,
}: ElectricalValue): number {
  if (
    typeof input === "number" &&
    Number.isFinite(input) &&
    (!positive || input > 0)
  )
    return input
  let range = ""
  if (positive) range = "positive "
  return fail(
    "electrical_input",
    `${label}: explicit finite ${range}value required`,
  )
}
