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

test("crossed layer capacitance is independent of declaration order", async () => {
  const results = []
  for (const reverse of [false, true]) {
    const selected = <CopperTrace name="Selected" width={0.15} />
    const neighbour = (
      <CopperTrace
        name="Neighbour"
        net="net.OTHER"
        startX={0}
        endX={0}
        startY={-2}
        endY={2}
        width={0.15}
        points={[
          { x: 0, y: 0.5, via: true, fromLayer: "top", toLayer: "inner1" },
          { x: 0, y: 2.5 },
          { x: 0, y: 3.5, via: true, fromLayer: "inner1", toLayer: "top" },
        ]}
      />
    )
    let children = (
      <>
        {selected}
        {neighbour}
      </>
    )
    if (reverse)
      children = (
        <>
          {neighbour}
          {selected}
        </>
      )
    const circuit = await renderCopperGeometryBoard({ children })
    const input = copperExperiment({ circuit, distanceMm: 1 })
    const geometrySolver = new CopperGeometryExtractionSolver(input)
    geometrySolver.solve()
    const experiment = geometrySolver.getOutput()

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
    const crossing = correction.records.find((r) => r.distanceMm === 0)
    expect(crossing?.angleSine).toBe(1)
    expect(crossing?.capacitanceF).toBeGreaterThan(0)
    results.push(crossing!.capacitanceF!)
  }
  // A 96-interval replay with the same boundary mesh gives 75.989 fF.
  expect(results[0] * 1e15).toBeCloseTo(75.989, 0)
  expect(results[0] / results[1]).toBeCloseTo(1, 10)
})
