import { test } from "bun:test"
import assert from "node:assert/strict"
import { TransmissionLineRlgcSolver } from "../../../src/rlgc"
import {
  CopperTrace,
  copperExperiment,
  renderCopperGeometryBoard,
} from "../../fixtures/copper-geometry-board"
import { syntheticMaterials } from "../../fixtures/synthetic-materials"

import { solveCopperExperiment } from "../../fixtures/transmission-line-rlgc"

test("accepts unioned wires", async () => {
  const circuit = await renderCopperGeometryBoard({
    children: (
      <>
        <CopperTrace name="First" width={0.3} />
        <CopperTrace name="Signal" startY={0.3} width={0.3} net="net.SIGNAL" />
      </>
    ),
  })
  const copperGeometry = solveCopperExperiment(copperExperiment({ circuit }))
  const solver = new TransmissionLineRlgcSolver({
    ...copperGeometry,
    materials: {
      ...syntheticMaterials,
      maskThicknessMm: 0,
      maskRelativePermittivity: 1,
      maskLossTangent: 0,
      laminateLossTangent: 0,
    },
    artifactPrefix: "test",
  })
  solver.solve()
  assert(solver.getOutput().rlgc!)
})
