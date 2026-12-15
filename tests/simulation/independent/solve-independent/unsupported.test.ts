import { test } from "bun:test"
import assert from "node:assert/strict"
import { ChannelTransientAnalysisSolver } from "../../../../src"
import { independentDeck } from "../../../fixtures/independent-deck"

test("unknown coupling, active expressions and executable controls stop before dispatch", async () => {
  let calls = 0
  for (const device of [
    "K1 La Lb 0.1",
    "Bx foo 0 V=v(x)",
    "Rbad x 0 {v(y)}",
    ".include external",
    ".control\nshell echo nope\n.endc",
  ]) {
    await assert.rejects(
      ChannelTransientAnalysisSolver.solveIndependent({
        deck: independentDeck.replace(".save", `${device}\n.save`),
        runSolver: async () => {
          calls++
          throw new Error("Unexpected dispatch")
        },
        sampleStepSeconds: 5e-12,
      }),
      { code: "simulation_capability" },
    )
  }
  assert.equal(calls, 0)
})
