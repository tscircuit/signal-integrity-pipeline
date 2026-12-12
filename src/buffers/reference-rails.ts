import {
  type IbisBuffer,
  IbisReferenceError,
  resolveIbisReferences,
} from "@tscircuit/ibis-to-spice"
import { fail } from "./diagnostics"
import { failReferenceVoltage } from "./fail-reference-voltage"
import type { PinBinding } from "./inspect-shared"
import type { ReferencePorts } from "./reference-ports"

/** Resolve converter rail ports from the Circuit JSON binding. */
export function referenceRails({
  binding,
  buffer,
}: {
  binding: PinBinding
  buffer: IbisBuffer
}): ReferencePorts {
  const { model, component, pin, port } = binding
  const explicit = model.ibis_pin_name_to_reference_source_port_ids?.[pin]
  try {
    return resolveIbisReferences({
      component,
      pin,
      pinToSourcePort: model.ibis_pin_name_to_source_port_id,
      voltageCheck: { buffer, corner: binding.corner ?? "typical" },
      explicitReferences: {
        pullup: explicit?.pullup_reference_source_port_id,
        pulldown: explicit?.pulldown_reference_source_port_id,
        powerClamp: explicit?.power_clamp_reference_source_port_id,
        groundClamp: explicit?.ground_clamp_reference_source_port_id,
        external: explicit?.external_reference_source_port_id,
      },
    })
  } catch (error) {
    if (error instanceof IbisReferenceError) {
      if (error.reason === "ambiguous")
        fail("ibis_reference_ambiguous", `${port}: ${error.message}`)
      if (error.reason === "shorted")
        fail("ibis_reference_short", `${port}: ${error.message}`)
    }
    failReferenceVoltage({ buffer, error })
  }
}
