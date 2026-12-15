import type { Dielectric } from "../model"
import { fail } from "./diagnostics"
import { type CircuitJson, validateCircuitRecords } from "./schema"
import { stackupFrequency } from "./stackup-frequency"
import { stackupLayer } from "./stackup-layer"
import { uniformValue } from "./uniform-value"

/** The selected layer geometry and the corresponding electrical inputs. */
type SimulationStackup = { circuitJson: CircuitJson; materials: Dielectric }

/** Read one complete material profile from the board without changing caller records. */
export function simulationStackup(circuitJson: CircuitJson): SimulationStackup {
  if (!Array.isArray(circuitJson))
    fail("circuit_schema", "Expected a Circuit JSON record array")
  const stacks = circuitJson.filter((item) => item?.type === "pcb_stackup")
  if (stacks.length !== 1)
    fail("stackup", "Expected one pcb_stackup in Circuit JSON", {
      hint: 'Use <board fabricatorPreset="jlcpcb_standard"> for a matching construction or import the actual board stackup.',
    })
  validateCircuitRecords(stacks)
  const stack = stacks[0]
  const frequency = stackupFrequency(stack)
  const layers = stack.layers.map((layer) => stackupLayer({ layer, frequency }))
  const copper = layers.filter((layer) => layer.layer_type === "copper")
  const laminate = layers.filter((layer) => layer.layer_type === "dielectric")
  const masks = layers.filter((layer) => layer.layer_type === "soldermask")
  const thickness = uniformValue(masks.map((layer) => layer.thickness))
  const roughness = uniformValue(
    copper.map((layer) => layer.rms_surface_roughness),
  )
  const conductivity = uniformValue(
    copper.map((layer) => layer.electrical_conductivity_s_per_m),
  )
  const loss = uniformValue(laminate.map((layer) => layer.loss_tangent))
  let maskEr = uniformValue(masks.map((layer) => layer.relative_permittivity))
  let maskLoss = uniformValue(
    masks.map(
      (layer) =>
        layer.dielectric_characteristics?.find(
          (row) => row.frequency_hz === frequency,
        )?.loss_tangent,
    ),
  )
  // No mask volume exists on an explicitly bare board.
  if (thickness === 0) {
    maskEr = 1
    maskLoss = 0
  }
  const fields: string[] = []
  if (conductivity === undefined)
    fields.push("copper.electrical_conductivity_s_per_m")
  if (roughness === undefined) fields.push("copper.rms_surface_roughness")
  if (
    laminate.some(
      (layer) => layer.dielectric_properties_frequency_hz === undefined,
    )
  )
    fields.push("dielectric.dielectric_properties_frequency_hz")
  if (loss === undefined) fields.push("dielectric.loss_tangent")
  if (laminate.some((layer) => layer.relative_permittivity === undefined))
    fields.push("dielectric.relative_permittivity")
  if (thickness === undefined) fields.push("soldermask.thickness")
  if (maskEr === undefined) fields.push("soldermask.relative_permittivity")
  if (maskLoss === undefined)
    fields.push("soldermask.dielectric_characteristics[].loss_tangent")
  if (fields.length)
    fail(
      "stackup",
      "Missing or nonuniform Circuit JSON pcb_stackup fields: " +
        fields.join(", "),
      {
        subjects: [
          { kind: "record", id: stack.pcb_stackup_id },
          ...fields.map((id) => ({
            kind: "option" as const,
            id: "pcb_stackup.layers." + id,
          })),
        ],
        hint: "Complete the corresponding pcb_stackup layers with fabrication data. Only declare zero soldermask thickness for bare copper.",
      },
    )
  return {
    circuitJson: circuitJson.map((item) => {
      if (item === stack) return { ...stack, layers }
      return item
    }),
    materials: {
      copperConductivitySm: conductivity!,
      copperRoughnessRmsUm: roughness! * 1000, // Circuit JSON lengths are in millimetres.
      permittivityFrequencyHz: frequency,
      laminateLossTangent: loss!,
      maskThicknessMm: thickness!,
      maskRelativePermittivity: maskEr!,
      maskLossTangent: maskLoss!,
    },
  }
}
