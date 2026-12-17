import type { PcbStackup } from "circuit-json"

/** One physical layer in the supplied stack. */
type Layer = PcbStackup["layers"][number]

/** Project a measured row onto the scalar fields used by geometry extraction. */
export function stackupLayer({
  layer,
  frequency,
}: {
  layer: Layer
  frequency: number
}): Layer {
  if (layer.layer_type === "copper") return layer
  const row = layer.dielectric_characteristics?.find(
    (item) => item.frequency_hz === frequency,
  )
  if (!row) return layer
  if (layer.layer_type === "soldermask")
    return {
      ...layer,
      relative_permittivity:
        row.relative_permittivity ?? layer.relative_permittivity,
    }
  const scalar = layer.dielectric_properties_frequency_hz
  const measured = {
    ...layer,
    dielectric_properties_frequency_hz: frequency,
    relative_permittivity: row.relative_permittivity,
    loss_tangent: row.loss_tangent,
  }
  if (scalar !== undefined && scalar !== frequency) return measured
  return {
    ...measured,
    relative_permittivity:
      row.relative_permittivity ?? layer.relative_permittivity,
    loss_tangent: row.loss_tangent ?? layer.loss_tangent,
  }
}
