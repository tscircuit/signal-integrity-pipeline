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

test("includes an oblique wire pair at the copper-edge cutoff", async () => {
  // The closest centerline points are 0.75 mm apart, with two 0.125 mm half-widths.
  const circuit = await renderCopperGeometryBoard({
    children: (
      <>
        <CopperTrace name="Selected" startX={-4} endX={0} width={0.25} />
        <CopperTrace
          name="Neighbour"
          net="net.OTHER"
          startX={0.75}
          endX={5}
          endY={0.3}
          width={0.25}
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
  const cutoffMm = 0.5
  const atCutoff = routeOblique({
    ...obliqueInput,
    scope: { ...input.scope, nearbyGapMm: cutoffMm },
  })
  const belowCutoff = routeOblique({
    ...obliqueInput,
    scope: { ...input.scope, nearbyGapMm: cutoffMm - 1e-7 },
  })

  expect(atCutoff.records).toHaveLength(1)
  expect(belowCutoff.records).toHaveLength(0)
})
