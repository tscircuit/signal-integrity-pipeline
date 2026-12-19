import { expect, test } from "bun:test"
import { simulationStackup } from "../../../src/board"
import {
  buildCrossSection,
  TransmissionLineRlgcSolver,
} from "../../../src/rlgc"
import {
  fixtureExperiment,
  renderRoutedCopper,
} from "../../fixtures/routed-copper"
import { solveCopperExperiment } from "../../fixtures/transmission-line-rlgc"

test("selected laminate losses follow the TSX board through copper gaps and change shunt conductance", async () => {
  const board = await renderRoutedCopper()
  const stack = board.circuitJson.find(
    (record) => record.type === "pcb_stackup",
  )!
  const laminates = stack.layers.filter(
    (layer) => layer.layer_type === "dielectric",
  )
  for (const [index, layer] of laminates.entries()) {
    layer.dielectric_characteristics = [
      { frequency_hz: 1e8, relative_permittivity: 5, loss_tangent: 0.09 },
      {
        frequency_hz: 1e9,
        relative_permittivity: [4.1, 4.2, 4.3][index],
        loss_tangent: [0.03, 0.01, 0][index],
      },
    ]
  }
  const original = structuredClone(board.circuitJson)
  const resolved = simulationStackup(board.circuitJson)
  expect(board.circuitJson).toEqual(original)
  const input = solveCopperExperiment({
    ...fixtureExperiment(board),
    ...resolved,
  })
  const geometry = input.copper!
  const section = buildCrossSection({
    geometry,
    wireSection: geometry.sections[0],
    materials: input.materials,
  })
  expect(
    section.dielectricLayers.map((layer) => [
      layer.relativePermittivity,
      layer.lossTangent,
    ]),
  ).toEqual([
    [4.3, 0],
    [4.3, 0],
    [4.2, 0.01],
    [4.1, 0.03],
    [4.1, 0.03],
    [3.3, 0.025],
  ])
  const solver = new TransmissionLineRlgcSolver(input)
  solver.solve()
  const mixed = solver.getOutput().rlgc!
  expect(mixed.materials.laminateLossTangent).toEqual([0, 0.01, 0.03])
  const baseline = new TransmissionLineRlgcSolver({
    ...input,
    materials: { ...input.materials, laminateLossTangent: 0 },
  })
  baseline.solve()
  const omega = 2 * Math.PI * input.materials.permittivityFrequencyHz
  const conductance =
    omega *
    mixed.crossSectionSolutions[0].rlgcMatrices
      .dielectricLossFaradsPerMeter[0][0]
  expect(conductance).toBeGreaterThan(
    omega *
      baseline.getOutput().rlgc!.crossSectionSolutions[0].rlgcMatrices
        .dielectricLossFaradsPerMeter[0][0],
  )
})
