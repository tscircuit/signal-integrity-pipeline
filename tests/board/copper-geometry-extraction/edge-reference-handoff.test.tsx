import "graphics-debug/matcher"
import { expect, test } from "bun:test"
import assert from "node:assert/strict"
import { CopperGeometryExtractionSolver } from "../../../src/board"
import {
  CopperTrace,
  copperExperiment,
  renderCopperGeometryBoard,
} from "../../fixtures/copper-geometry-board"

test("uses continuous edge references from two separate pours", async () => {
  const circuit = await renderCopperGeometryBoard({
    children: <CopperTrace name="Signal" />,
    reference: (
      <>
        <copperpour
          connectsTo="net.GND"
          layer="inner1"
          unbroken
          outline={[
            { x: -5, y: 0.25 },
            { x: -0.2, y: 0.25 },
            { x: -0.2, y: 1.25 },
            { x: -5, y: 1.25 },
          ]}
        />
        <copperpour
          connectsTo="net.GND"
          layer="inner1"
          unbroken
          outline={[
            { x: 0.2, y: 0.25 },
            { x: 5, y: 0.25 },
            { x: 5, y: 1.25 },
            { x: 0.2, y: 1.25 },
          ]}
        />
      </>
    ),
  })
  const input = copperExperiment({ circuit })
  assert.throws(() => new CopperGeometryExtractionSolver(input).solve(), {
    code: "stackup",
  })
  assert.throws(
    () =>
      new CopperGeometryExtractionSolver({
        ...input,
        referenceEdgeLimitMm: 0.25,
      }).solve(),
    { code: "stackup" },
  )
  assert.throws(
    () =>
      new CopperGeometryExtractionSolver({
        ...input,
        referenceEdgeLimitMm: NaN,
      }).solve(),
    { code: "simulation_scope" },
  )
  const solver = new CopperGeometryExtractionSolver({
    ...input,
    referenceEdgeLimitMm: 2,
  })
  solver.solve()
  assert.ok(
    solver
      .getOutput()
      .copper!.warnings.some((w) => w.includes("Reference edge approximation")),
  )
  const { sections } = solver.getOutput().copper!
  assert.deepEqual(
    sections.map(({ startMm, endMm }) => [startMm, endMm]),
    [
      [-4, 0],
      [0, 4],
    ],
  )
  assert.equal(
    new Set(
      sections.flatMap(({ references }) =>
        references.map(({ pcbCopperPourId }) => pcbCopperPourId),
      ),
    ).size,
    2,
  )
  await expect(solver.visualize()).toMatchGraphicsSvg(import.meta.path, {
    backgroundColor: "#ffffff",
  })
})
