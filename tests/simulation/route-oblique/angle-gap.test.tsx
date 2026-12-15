import { expect, test } from "bun:test"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { CopperGeometryExtractionSolver } from "../../../src/board"
import { TransmissionLineRlgcSolver } from "../../../src/rlgc"
import { routeLadder, routeOblique } from "../../../src/simulation"
import {
  CopperTrace,
  copperExperiment,
  renderCopperGeometryBoard,
} from "../../fixtures/copper-geometry-board"

test("a four nanometre skew retains electrostatic coupling", async () => {
  const circuit = await renderCopperGeometryBoard({
    children: (
      <>
        <CopperTrace name="Selected" />
        <CopperTrace
          name="Neighbour"
          net="net.OTHER"
          startY={0.5}
          endY={0.500004}
        />
      </>
    ),
  })
  const input = copperExperiment({ circuit, distanceMm: 1 })
  const geometrySolver = new CopperGeometryExtractionSolver(input)
  geometrySolver.solve()
  const experiment = geometrySolver.getOutput()
  expect(experiment.copper!.wires).toHaveLength(2)

  const materials = {
    ...syntheticPhysics.materials,
    maskThicknessMm: 0.02,
    maskRelativePermittivity: 3.3,
    maskLossTangent: 0.025,
    laminateLossTangent: 0.02,
  }
  const rlgcSolver = new TransmissionLineRlgcSolver({
    ...experiment,
    materials,
    artifactPrefix: "test",
  })
  rlgcSolver.solve()
  const extracted = rlgcSolver.getOutput().rlgc!
  const ladder = routeLadder({
    extracted,
    endpoint: ({ wire, point }) => `n${wire.wireIndex}_${point.join("_")}`,
    riseSeconds: 230e-12,
  })
  const obliqueInput = {
    geometry: experiment.copper!,
    extracted,
    ladder,
    materials,
  }

  const correction = routeOblique({ ...obliqueInput, scope: input.scope })
  expect(
    extracted.solvedWireSections.every((section) => section.wires.length === 1),
  ).toBe(true)
  expect(correction.lines).toHaveLength(1)
  expect(correction.records[0].capacitanceF).toBeGreaterThan(0)
})
