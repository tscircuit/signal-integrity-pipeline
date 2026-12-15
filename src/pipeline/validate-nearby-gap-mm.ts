import { fail } from "./diagnostics"

/** Check a caller's nearby copper gap at the preparation boundary. */
export function validateNearbyGapMm(nearbyGapMm?: number): number | undefined {
  if (nearbyGapMm === undefined) return
  if (!Number.isFinite(nearbyGapMm) || nearbyGapMm <= 0) {
    fail(
      "simulation_scope",
      "Copper search gap must be finite and positive (mm).",
      {
        subjects: [{ kind: "option", id: "nearbyGapMm" }],
      },
    )
  }
  return nearbyGapMm
}
