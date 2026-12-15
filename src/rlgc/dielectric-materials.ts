import { snapshot } from "../kernel"
import type { Board, Dielectric, Rlgc } from "../model"
import { fail } from "./diagnostics"

/** Origin of the effective soldermask thickness. */
export type MaskThicknessSource = Rlgc["maskThicknessSource"]

/** Effective material properties and the origin of their mask thickness. */
interface ResolvedMaterials {
  materials: Dielectric
  maskThicknessSource: MaskThicknessSource
}

/** Resolve the stackup and caller material declarations once before stepping. */
export function resolveMaterials({
  explicitMaterials,
  stackupMaskThicknessMm,
}: {
  explicitMaterials: Board["materials"]
  stackupMaskThicknessMm: number | null
}): ResolvedMaterials {
  const thickness = explicitMaterials.maskThicknessMm
  let maskThicknessSource: MaskThicknessSource = "explicit"
  if (thickness === undefined) maskThicknessSource = "stackup"
  let maskThickness = stackupMaskThicknessMm
  if (thickness !== undefined) maskThickness = thickness
  if (maskThickness === null)
    fail({
      code: "cross_section_geometry",
      text: "Specify materials.maskThicknessMm or stackup soldermask thickness. Use zero for bare copper.",
    })
  const materials = { ...explicitMaterials, maskThicknessMm: maskThickness }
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
      text: "Declare a positive materials.permittivityFrequencyHz",
    })
  const rms = materials.copperRoughnessRmsUm
  if (!Number.isFinite(rms) || rms < 0)
    fail({
      code: "cross_section_geometry",
      text: "copperRoughnessRmsUm must be finite and nonnegative",
    })
  if (
    !Number.isFinite(maskThicknessMm) ||
    maskThicknessMm < 0 ||
    !Number.isFinite(maskRelativePermittivity) ||
    maskRelativePermittivity < 1 ||
    !Number.isFinite(maskLossTangent) ||
    maskLossTangent < 0 ||
    !Number.isFinite(laminateLossTangent) ||
    laminateLossTangent < 0
  ) {
    fail({
      code: "cross_section_geometry",
      text: "Soldermask needs nonnegative thickness, relative permittivity >= 1, and nonnegative loss tangents for mask and laminate",
    })
  }
  return { materials: snapshot(materials), maskThicknessSource }
}
