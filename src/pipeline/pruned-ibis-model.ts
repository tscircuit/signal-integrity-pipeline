import type { InspectedPin } from "../buffers"

/** Copy one IBIS model with only its retained port and reference mappings. */
export function prunedIbisModel({
  model,
  usedPins,
}: {
  model: InspectedPin["model"]
  usedPins: InspectedPin[]
}): InspectedPin["model"] {
  const ports = new Set(
    usedPins.flatMap((pin) => [pin.port, ...Object.values(pin.references)]),
  )
  const mappings = Object.entries(model.ibis_pin_name_to_source_port_id)
  return {
    ...model,
    ibis_pin_name_to_source_port_id: Object.fromEntries(
      mappings.filter(([, port]) => ports.has(port)),
    ),
    ibis_pin_name_to_reference_source_port_ids: Object.fromEntries(
      usedPins.map(({ pin, references }) => [
        pin,
        {
          pullup_reference_source_port_id: references.pullup,
          pulldown_reference_source_port_id: references.pulldown,
          power_clamp_reference_source_port_id: references.powerClamp,
          ground_clamp_reference_source_port_id: references.groundClamp,
          external_reference_source_port_id: references.external,
        },
      ]),
    ),
  }
}
