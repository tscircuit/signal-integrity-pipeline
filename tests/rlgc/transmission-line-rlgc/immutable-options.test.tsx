import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { TransmissionLineRlgcSolver } from "../../../src/rlgc"
import { renderTransmissionLineExperiment } from "../../fixtures/transmission-line-rlgc"

test("captures constructor options before stepping and freezes the published result", async () => {
  const input = await renderTransmissionLineExperiment()
  const baseline = new TransmissionLineRlgcSolver(input)
  baseline.solve()
  const materials = {
    ...syntheticPhysics.materials,
    maskThicknessMm: 0.02,
    maskRelativePermittivity: 3.3,
    maskLossTangent: 0.025,
    laminateLossTangent: 0.02,
  }
  const mutable = { ...input, materials, panelsPerEdge: 12 }
  const solver = new TransmissionLineRlgcSolver(mutable)
  solver.step()
  mutable.panelsPerEdge = 18
  materials.maskThicknessMm = 0.03
  solver.solve()
  const output = solver.getOutput()
  assert.deepEqual(output.rlgc, baseline.getOutput().rlgc)
  assert.deepEqual(solver.getArtifacts(), baseline.getArtifacts())
  assert.equal(output.panelsPerEdge, 12)
  assert(Object.isFrozen(output))
  assert(Object.isFrozen(solver.getArtifacts()))
  assert(Object.isFrozen(solver.getConstructorParams()[0]))
})
