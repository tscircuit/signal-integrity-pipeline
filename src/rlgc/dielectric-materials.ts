import type { Dielectric } from "../model"
import { fail } from "./diagnostics"

/** Validate the resolved stackup before assembling the field model. */
export function validateMaterials({
  materials,
  laminateCount,
}: {
  materials: Dielectric
  laminateCount: number
}): void {
  const {
    maskThicknessMm,
    maskRelativePermittivity,
    maskLossTangent,
    laminateLossTangent,
  } = materials
  if (
    !Number.isFinite(materials.permittivityFrequencyHz) ||
    materials.permittivityFrequencyHz <= 0
  )
    fail({
      code: "cross_section_geometry",
      text: "Declare a positive dielectric reference frequency in pcb_stackup",
    })
  const rms = materials.copperRoughnessRmsUm
  if (!Number.isFinite(rms) || rms < 0)
    fail({
      code: "cross_section_geometry",
      text: "copperRoughnessRmsUm must be finite and nonnegative",
    })
  const losses = [laminateLossTangent].flat()
  if (
    (typeof laminateLossTangent !== "number" &&
      losses.length !== laminateCount) ||
    losses.some((loss) => !Number.isFinite(loss) || loss < 0)
  )
    fail({
      code: "cross_section_geometry",
      text: "Declare one finite nonnegative loss tangent per laminate or a uniform value",
    })
  if (
    !Number.isFinite(maskThicknessMm) ||
    maskThicknessMm < 0 ||
    !Number.isFinite(maskRelativePermittivity) ||
    maskRelativePermittivity < 1 ||
    !Number.isFinite(maskLossTangent) ||
    maskLossTangent < 0
  ) {
    fail({
      code: "cross_section_geometry",
      text: "Soldermask needs nonnegative thickness, relative permittivity >= 1, and nonnegative loss tangent",
    })
  }
}
