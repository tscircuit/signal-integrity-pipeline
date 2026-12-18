import type { CircuitJson } from "circuit-json"
import type { Dielectric } from "../../src/model"

/** Attach synthetic measurements only to regression boards, never user imports. */
export function syntheticStackup({
  circuitJson,
  materials,
}: {
  circuitJson: CircuitJson
  materials: Dielectric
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
    const loss = materials.laminateLossTangent
    const losses = [loss].flat()
    const layers = record.layers
      .filter((layer) => layer.layer_type !== "soldermask")
      .map((layer) => {
        if (layer.layer_type === "copper")
          return {
            ...layer,
            electrical_conductivity_s_per_m: materials.copperConductivitySm,
            rms_surface_roughness: materials.copperRoughnessRmsUm / 1000,
          }
        let loss_tangent = loss
        if (typeof loss_tangent !== "number") loss_tangent = losses.pop()!
        return {
          ...layer,
          loss_tangent,
          dielectric_characteristics: [
            {
              frequency_hz,
              relative_permittivity: layer.relative_permittivity,
              loss_tangent,
            },
          ],
        }
      })
    return { ...record, layers: [mask, ...layers, mask] }
  })
}
