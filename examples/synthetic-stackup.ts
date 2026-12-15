import type { CircuitJson } from "circuit-json"
import { syntheticMaterials } from "./synthetic-physics"

/** Attach synthetic measurements only to regression boards, never user imports. */
export function syntheticStackup({
  circuitJson,
  materials = syntheticMaterials,
}: {
  circuitJson: CircuitJson
  materials?: { [K in keyof typeof syntheticMaterials]: number }
}): CircuitJson {
  const frequency_hz = materials.permittivityFrequencyHz
  const mask = {
    layer_type: "soldermask" as const,
    thickness: materials.maskThicknessMm,
    relative_permittivity: materials.maskRelativePermittivity,
    dielectric_characteristics: [
      { frequency_hz, loss_tangent: materials.maskLossTangent },
    ],
  }
  return circuitJson.map((record) => {
    if (record.type !== "pcb_stackup") return record
    const layers = record.layers
      .filter((layer) => layer.layer_type !== "soldermask")
      .map((layer) => {
        if (layer.layer_type === "copper")
          return {
            ...layer,
            electrical_conductivity_s_per_m: materials.copperConductivitySm,
            rms_surface_roughness: materials.copperRoughnessRmsUm / 1000,
          }
        return {
          ...layer,
          dielectric_properties_frequency_hz: frequency_hz,
          loss_tangent: materials.laminateLossTangent,
          dielectric_characteristics: [
            {
              frequency_hz,
              relative_permittivity: layer.relative_permittivity,
              loss_tangent: materials.laminateLossTangent,
            },
          ],
        }
      })
    return { ...record, layers: [mask, ...layers, mask] }
  })
}
