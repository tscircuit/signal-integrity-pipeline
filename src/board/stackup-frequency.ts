import type { PcbStackup } from "circuit-json"
import { fail } from "./diagnostics"

/** Require a unique exact reference shared by all characterized layers. */
export function stackupFrequency(stack: PcbStackup): number {
  let common: number[] | undefined
  const subjects = [{ kind: "record" as const, id: stack.pcb_stackup_id }]
  for (const layer of stack.layers) {
    if (layer.layer_type === "copper") continue
    const frequencies = layer.dielectric_characteristics?.map(
      (row) => row.frequency_hz,
    )
    if (!frequencies) continue
    if (new Set(frequencies).size !== frequencies.length)
      fail(
        "stackup",
        "Expected unique positive frequency_hz values per pcb_stackup layer",
        { subjects },
      )
    if (common === undefined) common = frequencies
    else common = common.filter((hz) => frequencies.includes(hz))
  }
  if (!common || common.length !== 1)
    fail(
      "stackup",
      "Expected one common dielectric reference frequency in pcb_stackup",
      {
        subjects: [
          ...subjects,
          {
            kind: "option",
            id: "pcb_stackup.layers.dielectric_characteristics.frequency_hz",
          },
        ],
        hint: "Supply one shared dielectric_characteristics[].frequency_hz across layers.",
      },
    )
  return common[0]
}
