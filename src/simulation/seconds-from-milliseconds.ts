import { fail } from "./diagnostics"
import { MILLISECONDS_PER_SECOND } from "./netlist/milliseconds-per-second"

/** Validates a declared time in milliseconds and returns it in seconds. */
export function secondsFromMilliseconds({
  value,
  label,
  positive = false,
}: {
  value: number | undefined
  label: string
  positive?: boolean
}): number {
  if (
    typeof value === "number" &&
    Number.isFinite(value) &&
    (value > 0 || (!positive && value === 0))
  ) {
    return value / MILLISECONDS_PER_SECOND
  }
  let range = "nonnegative"
  if (positive) range = "positive"
  return fail(
    "simulation_timing",
    `${label}: finite ${range} milliseconds required`,
  )
}
