import { fail } from "./fail"
import { isSafeId } from "./is-safe-id"

/** Require a serialized identifier safe for artifact paths and SPICE. */
export function safeId(raw: unknown): string {
  if (typeof raw === "string" && isSafeId(raw)) return raw
  return fail(
    "simulation_id",
    "Serialized simulation IDs must be safe stable identifiers",
  )
}
