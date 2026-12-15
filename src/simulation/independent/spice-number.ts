import { fail } from "../diagnostics"

const units = new Map<string, number>([
  ["f", 1e-15],
  ["p", 1e-12],
  ["n", 1e-9],
  ["u", 1e-6],
  ["m", 1e-3],
  ["k", 1e3],
  ["g", 1e9],
])

/** Admit only decimal literals with unambiguous SPICE suffixes. */
export function spiceNumber(token: string): number {
  const suffix = units.get(token.slice(-1))
  let digits = token
  if (suffix) digits = token.slice(0, -1)
  const value = Number(digits) * (suffix ?? 1)
  if (
    !digits ||
    !Number.isFinite(value) ||
    [...digits].some((c) => !"0123456789.e+-".includes(c))
  )
    fail(
      "simulation_capability",
      `Expected a numeric SPICE literal, got ${token}`,
    )
  return value
}
