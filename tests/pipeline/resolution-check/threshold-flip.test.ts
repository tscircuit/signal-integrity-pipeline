import { test } from "bun:test"
import assert from "node:assert/strict"
import { resolutionCheck } from "../../../src/pipeline/resolution-check"
import { routedVisualFixture } from "../../fixtures/routed-visual"

test("a 4 mV refinement that breaks the quiet low guide is sensitive", async () => {
  const { root } = await routedVisualFixture()
  const [run] = root.getOutput().channelSimulations
  const [probe] = run.capture.probes
  const [measurement] = run.measurements
  const [base, time] = [0.798, 0.802].map((v) => ({
    ...run,
    compiled: { ...run.compiled, stepSeconds: run.compiled.durationSeconds },
    capture: {
      ...run.capture,
      timestampsSeconds: [0, run.compiled.durationSeconds],
      probes: [{ ...probe, voltageLevels: [0, v] }],
    },
    measurements: [
      {
        ...measurement,
        margin: {
          sampledBits: 1,
          missedCenters: 0,
          constantPatternMarginV: 0.8 - v,
        },
      },
    ],
  }))
  const result = resolutionCheck({ base, time, space: base })
  assert.ok(result.probes[0].timeMaxDeltaV < result.thresholdV)
  assert.equal(result.status, "sensitive")
  assert.equal(result.probes[0].decisionChanged, true)
})
