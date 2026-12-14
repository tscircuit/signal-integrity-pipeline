import { fail } from "./diagnostics"

/** Default lateral search distance for channel simulation planning, in millimetres. */
const DEFAULT_NEARBY_GAP_MM = 32

/** Normalize a caller's nearby copper gap at the preparation boundary. */
export function validateNearbyGapMm(
  nearbyGapMm: number = DEFAULT_NEARBY_GAP_MM,
): number {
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
