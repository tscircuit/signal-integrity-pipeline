import type { IbisDocument } from "@tscircuit/ibis-to-spice"
import { fail } from "./diagnostics"
import { NON_SIGNAL_MODELS, type PinBinding } from "./inspect-shared"

/** Selects a buffer for a physical signal pin; rail and unconnected pins have none. */
export function selectedModelName({
  binding,
  selectors,
}: {
  binding: PinBinding
  selectors: IbisDocument["selectors"]
}): string | undefined {
  const { model, component, pin, port } = binding
  const physical = component.pins[pin]
  if (!physical)
    fail("ibis_pin_missing", `${port}: physical IBIS pin ${pin} is missing`, {
      subjects: [{ kind: "record", id: port }],
    })
  if (NON_SIGNAL_MODELS.includes(physical.model.toLowerCase())) return undefined

  // IBIS 7.2 §5 [Pin] names either a [Model] or a [Model Selector].
  const choices = selectors[physical.model] ?? [physical.model]
  let name = model.ibis_pin_name_to_model_name?.[pin]
  if (name === undefined && choices.length === 1) name = choices[0]
  if (!name || !choices.includes(name))
    fail(
      "ibis_model_choice",
      `${port}: choose an IBIS model from ${choices.join(", ")}`,
      { subjects: [{ kind: "record", id: port }] },
    )
  return name
}
