import { fail } from "./diagnostics"

/** Reject invalid explicit tolerances before planning or simplifying IBIS sources. */
export function validateIbisSwitchingCoefficientTolerance(
  tolerance: number | undefined,
): void {
  if (tolerance === undefined) return
  if (!Number.isFinite(tolerance) || tolerance < 0) {
    fail(
      "simulation_scope",
      "ibisSwitchingCoefficientTolerance must be finite and nonnegative",
      {
        subjects: [{ kind: "option", id: "ibisSwitchingCoefficientTolerance" }],
      },
    )
  }
}
