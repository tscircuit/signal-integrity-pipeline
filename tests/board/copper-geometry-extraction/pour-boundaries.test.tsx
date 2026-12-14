import "graphics-debug/matcher"
import { expect, test } from "bun:test"
import assert from "node:assert/strict"
import { CopperGeometryExtractionSolver } from "../../../src/board"
import {
  CopperTrace,
  copperExperiment,
  renderCopperGeometryBoard,
} from "../../fixtures/copper-geometry-board"

test("draws the three reference intervals across a copper cutout", async () => {
  const circuit = await renderCopperGeometryBoard({
    children: (
      <>
        <CopperTrace name="Crossing" startX={-6} endX={6} width={0.35} />
        <cutout
          shape="polygon"
          points={[
            { x: -1.35, y: 0 },
            { x: 0, y: -1 },
            { x: 1.35, y: 0 },
            { x: 0, y: 1 },
          ]}
        />
      </>
    ),
  })
  const solver = new CopperGeometryExtractionSolver({
    ...copperExperiment({
      circuit,
      required: ["CrossingStart", "CrossingEnd"],
    }),
    referenceEdgeLimitMm: 2,
  })
  solver.solve()
  const { sections } = solver.getOutput().copper!
  assert.equal(sections.length, 3)
  assert(sections[1].references[0].lateralGapMm)
  await expect(solver.visualize()).toMatchGraphicsSvg(import.meta.path, {
    backgroundColor: "#ffffff",
  })
})
