import { snapshot } from "../kernel"
import type { Dielectric, Rlgc } from "../model"
import { fail } from "./diagnostics"

/** Origin of the effective soldermask thickness. */
export type MaskThicknessSource = Rlgc["maskThicknessSource"]

/** Nominal board loss and soldermask properties when the caller supplies none. */
const assumedMaterials: Dielectric = Object.freeze({
  maskThicknessMm: 0.02,
  maskRelativePermittivity: 3.3,
  maskLossTangent: 0.025,
  laminateLossTangent: 0.02,
})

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
  explicitMaterials?: Partial<Dielectric>
  stackupMaskThicknessMm: number | null
}): ResolvedMaterials {
  let materials = assumedMaterials
  let maskThicknessSource: MaskThicknessSource = "assumed"
  if (stackupMaskThicknessMm !== null) {
    materials = { ...assumedMaterials, maskThicknessMm: stackupMaskThicknessMm }
    maskThicknessSource = "stackup"
  }
  if (explicitMaterials !== undefined) {
    materials = { ...materials, ...explicitMaterials }
    if (explicitMaterials.maskThicknessMm !== undefined)
      maskThicknessSource = "explicit"
  }
  const {
    maskThicknessMm,
    maskRelativePermittivity,
    maskLossTangent,
    laminateLossTangent,
  } = materials
  const rms = materials.copperRoughnessRmsUm
  if (rms !== undefined && (!Number.isFinite(rms) || rms < 0))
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
