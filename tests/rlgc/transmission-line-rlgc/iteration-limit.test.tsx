import { test } from "bun:test"
import assert from "node:assert/strict"
import { TransmissionLineRlgcSolver } from "../../../src/rlgc"
import { renderTransmissionLineExperiment } from "../../fixtures/transmission-line-rlgc"

test("solves the complete section on the first step", async () => {
  const solver = new TransmissionLineRlgcSolver(
    await renderTransmissionLineExperiment(),
  )
  assert.equal(solver.MAX_ITERATIONS, Infinity)
  solver.step()
  assert.equal(solver.stats.solvedSectionCount, 1)
  solver.solve()
  assert.equal(solver.solved, true)
})
