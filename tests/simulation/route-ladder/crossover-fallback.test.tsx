import { test } from "bun:test"
import assert from "node:assert/strict"
import { TransmissionLineRlgcSolver } from "../../../src/rlgc"
import type { RouteEndpoint } from "../../../src/simulation/channel-network-assembly"
import { routeLadder } from "../../../src/simulation/route-ladder"
import {
  fixtureExperiment,
  renderRoutedCopper,
} from "../../fixtures/routed-copper"
import { solveCopperExperiment } from "../../fixtures/transmission-line-rlgc"

/** Give each TSX copper point a distinct node within the route. */
function endpoint({ wire, point }: Parameters<RouteEndpoint>[0]): string {
  return `n${wire.wireIndex}_${point.join("_")}`
}

test("keeps five poles across conductor crossovers for the same in-band input", async () => {
  const { circuitJson, copperScope } = await renderRoutedCopper()
  const fields = new TransmissionLineRlgcSolver({
    ...solveCopperExperiment(fixtureExperiment({ circuitJson, copperScope })),
    artifactPrefix: "test",
  })
  fields.solve()
  const extracted = fields.getOutput().rlgc!
  const band = {
    riseSeconds: 300e-12,
    lowestStimulusFrequencyHz: 50e6,
    endpoint,
  }
  const covered = routeLadder({ ...band, extracted })
  // A tenfold increase in DC resistance shifts the crossover up by 100×.
  const highCrossover = routeLadder({
    ...band,
    extracted: {
      ...extracted,
      solvedWireSections: extracted.solvedWireSections.map((slice) => ({
        ...slice,
        rlgcMatrices: {
          ...slice.rlgcMatrices,
          dcResistanceOhmsPerMeter:
            slice.rlgcMatrices.dcResistanceOhmsPerMeter.map((row) =>
              row.map((resistance) => 10 * resistance),
            ),
        },
      })),
    },
  })
  assert.ok(covered.lines.some((line) => line.startsWith("RARCQ4")))
  assert.ok(!covered.lines.some((line) => line.startsWith("RARCQ5")))
  assert.ok(highCrossover.lines.some((line) => line.startsWith("RARCQ4")))
  assert.ok(!highCrossover.lines.some((line) => line.startsWith("RARCQ5")))
  assert.notDeepEqual(
    covered.lines.filter((line) => line.startsWith("RARCQ")),
    highCrossover.lines.filter((line) => line.startsWith("RARCQ")),
  )
})
