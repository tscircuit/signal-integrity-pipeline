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
  for (const layer of ["inner1", "inner2"] as const)
    for (const shield of [false, true])
      for (const reverse of [false, true]) {
        if (shield && layer === "inner1") continue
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
              { x: 0, y: 0.5, via: true, fromLayer: "top", toLayer: layer },
              { x: 0, y: 2.5 },
              { x: 0, y: 3.5, via: true, fromLayer: layer, toLayer: "top" },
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
        let reference = (
          <copperpour connectsTo="net.GND" layer="bottom" unbroken />
        )
        if (shield)
          reference = (
            <>
              {reference}
              <copperpour connectsTo="net.GND" layer="inner1" unbroken />
            </>
          )
        const circuit = await renderCopperGeometryBoard({ children, reference })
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
          endpoint: ({ wire, point }) =>
            `n${wire.wireIndex}_${point.join("_")}`,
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
        if (shield) {
          expect(crossing?.policy).toContain("intervening local reference")
          expect(crossing?.capacitanceF).toBeUndefined()
          continue
        }
        expect(crossing?.angleSine).toBe(1)
        expect(crossing?.capacitanceF).toBeGreaterThan(0)
        results.push(crossing!.capacitanceF!)
      }
  expect(results[2] / results[3]).toBeCloseTo(1, 10)
  // A 96-interval replay with the same boundary mesh gives 75.989 fF.
  expect(results[0] * 1e15).toBeCloseTo(75.989, 0)
  expect(results[0] / results[1]).toBeCloseTo(1, 10)
})
