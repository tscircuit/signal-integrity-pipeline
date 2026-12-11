import type { WireSection } from "../board"
import type { Copper, CrossSection, Dielectric } from "../model"
import { buildDielectricLayers } from "./build-dielectric-layers"
import { clipDielectricLayers } from "./clip-dielectric-layers"
import { fail } from "./diagnostics"
import { getCopperLayer } from "./get-copper-layer"

/** Project a wire section to the relative geometry and materials used by calculateRlgc. */
export function buildCrossSection({
  geometry: { stackup },
  wireSection,
  materials,
}: {
  geometry: Pick<Copper, "stackup">
  wireSection: WireSection
  materials: Dielectric
}): CrossSection {
  const [firstWire] = wireSection.wires
  if (!firstWire)
    fail({
      code: "cross_section_geometry",
      text: "A wire section needs at least one wire",
    })
  const { copperLayers } = stackup
  const conductors = wireSection.wires.map((wire, conductorIndex) => {
    const copperLayer = getCopperLayer({ copperLayers, layer: wire.layer })
    return {
      conductorId: String(conductorIndex),
      xMm: wire.lateralOffsetMm - firstWire.lateralOffsetMm,
      zMm: copperLayer.zMinMm,
      widthMm: wire.widthMm,
      thicknessMm: copperLayer.zMaxMm - copperLayer.zMinMm,
      conductivitySm: copperLayer.conductivitySm,
    }
  })
  const planes = wireSection.references.map((reference) => ({
    zMm: reference.surfaceZMm,
    conductivitySm: getCopperLayer({ copperLayers, layer: reference.layer })
      .conductivitySm,
  }))
  planes.sort((firstPlane, secondPlane) => firstPlane.zMm - secondPlane.zMm)
  return clipDielectricLayers({
    conductors,
    planes,
    dielectricLayers: buildDielectricLayers({ stackup, materials }),
  })
}
