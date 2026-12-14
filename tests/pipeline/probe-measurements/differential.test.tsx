import { test } from "bun:test"
import assert from "node:assert/strict"
import { formatSpiceVectors } from "../../../src/observation"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { probeMeasurements } from "../../../src/pipeline/probe-measurements"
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
  // Reuse the identical capture to isolate the evidence gate.
  const [experiment] = solver.experimentsAfter("ChannelTransientAnalysisSolver")
  const [blocked] = probeMeasurements({
    capture: run.capture,
    experiment: {
      ...experiment,
      deck: {
        ...experiment.deck!,
        evidence: {
          ...experiment.deck!.evidence,
          transitions: [{ unresolvedReturn: true }],
        },
      },
    },
  })
  assert.equal(blocked.unresolvedReturn, true)
  assert.equal(blocked.maximumV, pair.maximumV)
  assert.equal(blocked.margin, undefined)
  assert.equal(blocked.strobe, undefined)
  assert.ok(legs.length >= 2)
  for (const leg of legs) assert.equal(leg.guides, undefined)
})
