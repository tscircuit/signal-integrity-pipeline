import { expect, test } from "bun:test"
import { simulationStackup } from "../../../src/board/simulation-stackup"
import { measuredStackup } from "../../fixtures/measured-stackup"

test("each missing fabrication value identifies the stackup field instead of supplying a default", async () => {
  const board = await measuredStackup([1e9])
  for (const [type, field] of [
    ["copper", "electrical_conductivity_s_per_m"],
    ["copper", "rms_surface_roughness"],
    ["dielectric", "dielectric_characteristics"],
    ["dielectric", "relative_permittivity"],
    ["dielectric", "loss_tangent"],
    ["soldermask", "thickness"],
    ["soldermask", "relative_permittivity"],
    ["soldermask", "dielectric_characteristics[].loss_tangent"],
  ] as const) {
    const input = structuredClone(board)
    const stack = input.find((record) => record.type === "pcb_stackup")!
    const layer = stack.layers.find((item) => item.layer_type === type)!
    if (layer.layer_type !== "copper") {
      const key = field.split(".").at(-1)!
      Reflect.deleteProperty(layer, key)
      for (const row of layer.dielectric_characteristics ?? [])
        Reflect.deleteProperty(row, key)
    } else Reflect.deleteProperty(layer, field)
    expect(() => simulationStackup(input)).toThrow(
      expect.objectContaining({
        code: "stackup",
        subjects: expect.arrayContaining([
          { kind: "option", id: `pcb_stackup.layers.${type}.${field}` },
        ]),
      }),
    )
  }
})
