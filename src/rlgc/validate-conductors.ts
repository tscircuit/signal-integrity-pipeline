import { defaultCopperConductivitySm } from "../board"
import type { CrossSection } from "../model"
import { fail } from "./diagnostics"

/** Check conductor dimensions, clearance from planes and separation between rectangular conductors. */
export function validateConductors({ conductors, planes }: CrossSection): void {
  const ids = new Set(conductors.map((c) => c.conductorId))
  if (ids.size !== conductors.length || [...ids].some((id) => !id)) {
    fail({
      code: "cross_section_geometry",
      text: "Cross-section conductor IDs must be unique and nonempty",
    })
  }
  for (const c of conductors) {
    const conductivity = c.conductivitySm ?? defaultCopperConductivitySm
    const hasFiniteInputs = [
      c.xMm,
      c.zMm,
      c.widthMm,
      c.thicknessMm,
      conductivity,
    ].every(Number.isFinite)
    if (
      !hasFiniteInputs ||
      c.widthMm <= 0 ||
      c.thicknessMm <= 0 ||
      conductivity <= 0
    ) {
      fail({
        code: "cross_section_geometry",
        text: "Finite positive conductor dimensions and conductivity required",
      })
    }
    if (planes.some((p) => p.zMm >= c.zMm && p.zMm <= c.zMm + c.thicknessMm)) {
      fail({
        code: "cross_section_geometry",
        text: "A conductor touches or crosses a reference plane",
      })
    }
  }
  for (const [i, a] of conductors.entries()) {
    for (const b of conductors.slice(i + 1)) {
      const hasHorizontalOverlap =
        Math.abs(a.xMm - b.xMm) <= (a.widthMm + b.widthMm) / 2
      const hasVerticalOverlap =
        a.zMm <= b.zMm + b.thicknessMm && b.zMm <= a.zMm + a.thicknessMm
      if (hasHorizontalOverlap && hasVerticalOverlap)
        fail({
          code: "cross_section_geometry",
          text: `Conductor rectangles overlap or touch: conductor ${a.conductorId} (x ${a.xMm} mm, z ${a.zMm} mm, ${a.widthMm} x ${a.thicknessMm} mm) and conductor ${b.conductorId} (x ${b.xMm} mm, z ${b.zMm} mm, ${b.widthMm} x ${b.thicknessMm} mm)`,
        })
    }
  }
}
