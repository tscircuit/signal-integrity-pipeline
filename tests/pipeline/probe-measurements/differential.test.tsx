import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { formatSpiceVectors } from "../../../src/observation"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import {
  savedVectors,
  transientDurationSeconds,
  voltageNames,
} from "../../fixtures/routed-deck"
import { differentialIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"
import Differential from "../../fixtures/unit-differential"

test("only the actual positive-minus-negative voltage gets differential logic guides", async () => {
  const circuitJson = await renderSignals({
    tree: <Differential routedTermination />,
    expectedErrors: ["pcb_port_not_connected_error"],
  })
  const solver = new RoutedPipelineSolver({
    input: {
      ...syntheticPhysics,
      circuitJson,
      ibisSources: { "models/sn65hvd72.ibs": differentialIbis },
      nearbyGapMm: 1,
    },
    context: {
      progress: () => undefined,
      runSolver: async (request) => {
        const deck = request.files["simulation.cir"]
        const duration = transientDurationSeconds(deck)
        const times = Array.from(
          { length: 193 },
          (_, i) => (i * duration) / 192,
        )
        const raw = formatSpiceVectors([
          { name: "time", type: "time", values: times },
          ...voltageNames(savedVectors(deck)).map((name, i) => ({
            name: `v(${name})`,
            type: "voltage",
            values: times.map(
              (_, j) => Number(i === 0) * (0.3 - 0.6 * (Math.floor(j / 4) % 2)),
            ),
          })),
        ])
        return { stdout: "", stderr: "", files: { "waveform.raw": raw } }
      },
    },
  })
  await solver.solveAsync()
  const [run] = solver.getOutput().channelSimulations
  const [pair, ...legs] = run.measurements
  assert.equal(pair.guides?.low, -0.2)
  assert.equal(pair.guides?.high, 0.2)
  assert.ok(pair.margin?.sampledBits)
  assert.ok(legs.length >= 2)
  for (const leg of legs) {
    if (leg.name === pair.name + "_DIE") assert.equal(leg.guides?.high, 0.2)
    else assert.equal(leg.guides, undefined)
  }
})
