import { test } from "bun:test"
import assert from "node:assert/strict"
import { ChannelTransientAnalysisSolver } from "../../../../src"
import { createNativeSolver } from "../../../../src/adapters"
import { parseSpiceVectors } from "../../../../src/observation"
import { independentDeck } from "../../../fixtures/independent-deck"
import { ngspiceAvailable } from "../../../support/golden-checks"

test.skipIf(process.env.SI_NATIVE_TESTS !== "1" || !ngspiceAvailable())(
  "split lossless lines keep the terminated pair and give identical serial and concurrent samples",
  async () => {
    const waves = []
    for (const maxConcurrentRuns of [1, 2]) {
      const result = await ChannelTransientAnalysisSolver.solveIndependent({
        deck: independentDeck,
        runSolver: createNativeSolver({ maxConcurrentRuns }),
        sampleStepSeconds: 5e-12,
      })
      assert.equal(result.jobs.length, 2)
      assert.ok(
        result.jobs.some(
          (j) =>
            j.devices.includes("ta") &&
            j.devices.includes("tb") &&
            j.devices.includes("rclock") &&
            !j.devices.includes("tc"),
        ),
      )
      const vectors = parseSpiceVectors(result.toRaw())
      assert.deepEqual(vectors, result.vectors)
      const [time, ref, x, , z, diff] = vectors
      assert.equal(time.values.length, 401)
      assert.ok(ref.values.every((v) => v === 0.75))
      assert.deepEqual(
        diff.values,
        x.values.map((v, i) => v - z.values[i]),
      )
      waves.push(vectors)
    }
    assert.deepEqual(waves[0], waves[1])
  },
)
