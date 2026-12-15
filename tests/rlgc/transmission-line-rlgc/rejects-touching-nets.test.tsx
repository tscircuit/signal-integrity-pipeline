import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { TransmissionLineRlgcSolver } from "../../../src/rlgc"
import {
  CopperTrace,
  copperExperiment,
  renderCopperGeometryBoard,
} from "../../fixtures/copper-geometry-board"

import { solveCopperExperiment } from "../../fixtures/transmission-line-rlgc"

test("rejects touching nets", async () => {
  const circuit = await renderCopperGeometryBoard({
    children: (
      <>
        <CopperTrace name="First" width={0.3} />
        <CopperTrace name="Other" startY={0.3} width={0.3} net="net.OTHER" />
      </>
    ),
  })
  const copperGeometry = solveCopperExperiment(copperExperiment({ circuit }))
  const solver = new TransmissionLineRlgcSolver({
    ...copperGeometry,
    materials: {
      ...syntheticPhysics.materials,
      maskThicknessMm: 0,
      maskRelativePermittivity: 1,
      maskLossTangent: 0,
      laminateLossTangent: 0,
    },
    artifactPrefix: "test",
  })
  assert.throws(
    () => solver.solve(),
    {
      code: "cross_section_geometry",
      message:
        /Conductor rectangles overlap or touch: conductor 0 \(x 0 mm, z [\d.]+ mm, 0\.3 x [\d.]+ mm\) and conductor 1 \(x 0\.3 mm/,
    },
    "touching different nets remain an explicit failure",
  )
})
