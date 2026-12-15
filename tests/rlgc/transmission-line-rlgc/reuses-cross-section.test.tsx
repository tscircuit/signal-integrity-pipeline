import { test } from "bun:test"
import assert from "node:assert/strict"
import { TransmissionLineRlgcSolver } from "../../../src/rlgc"
import { renderTransmissionLineExperiment } from "../../fixtures/transmission-line-rlgc"

test("solves a pair once without a redundant cache lookup", async () => {
  const solver = new TransmissionLineRlgcSolver(
    await renderTransmissionLineExperiment(),
  )
  solver.step()
  assert.equal(solver.solved, false)
  assert.equal(solver.stats.uniqueSolveCount, 1)
  solver.solve()
  const result = solver.getOutput()
  assert.equal(result.rlgc!.crossSectionSolutions.length, 1)
  assert.equal(solver.stats.cacheHitCount, 0)
})
