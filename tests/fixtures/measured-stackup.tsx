import type { CircuitJson } from "../../src"
import { renderCoreBoard } from "../support/core-render"

/** Synthetic fabrication data on a rendered four-layer board. */
export async function measuredStackup(maskHz: number[]): Promise<CircuitJson> {
  const circuit = await renderCoreBoard({
    tree: (
      <board
        width={20}
        height={20}
        layers={4}
        thickness="1.6mm"
        fabricatorPreset="jlcpcb_standard"
      />
    ),
  })
  return circuit.map((record) => {
    if (record.type !== "pcb_stackup") return record
    const layers = record.layers.map((layer) => {
      if (layer.layer_type === "copper")
        return {
          ...layer,
          electrical_conductivity_s_per_m: 58e6,
          rms_surface_roughness: 0.0015,
        }
      if (layer.layer_type === "soldermask") return layer
      return {
        ...layer,
        dielectric_characteristics: [
          { frequency_hz: 1e8, relative_permittivity: 4.3, loss_tangent: 0.01 },
          { frequency_hz: 1e9, relative_permittivity: 4.1, loss_tangent: 0.02 },
        ],
      }
    })
    const mask = {
      layer_type: "soldermask" as const,
      thickness: 0.01524,
      relative_permittivity: 3.8,
      dielectric_characteristics: maskHz.map((frequency_hz) => ({
        frequency_hz,
        loss_tangent: 0,
      })),
    }
    return {
      ...record,
      layers: [
        mask,
        ...layers.filter((layer) => layer.layer_type !== "soldermask"),
        mask,
      ],
    }
  })
}
