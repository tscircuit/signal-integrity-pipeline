import { test } from "bun:test"
import assert from "node:assert/strict"
import { cornerExtremes } from "../../../src/pipeline/corner-extremes"
import { resolutionCheck } from "../../../src/pipeline/resolution-check"
import { routedVisualFixture } from "../../fixtures/routed-visual"

const limits = { mode: "checked", voltageV: 0.01, timeSeconds: 10e-12 } as const

test("a 4 mV refinement that breaks the quiet low guide is sensitive", async () => {
  const { root } = await routedVisualFixture()
  const [run] = root.getOutput().channelSimulations
  const [probe] = run.capture.probes
  const [measurement] = run.measurements
  const [base, time, close] = [0.798, 0.802, 0.799].map((v) => ({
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
        maximumV: v,
        margin: {
          sampledBits: 1,
          missedCenters: 0,
          missedCenterBits: [],
          constantPatternMarginV: 0.8 - v,
          worstCenterV: 0.8 - v,
        },
      },
    ],
  }))
  const result = resolutionCheck({ limits, base, time, space: base })
  assert.ok(result.probes[0].timeMaxDeltaV < result.thresholdV)
  assert.equal(result.status, "sensitive")
  assert.equal(result.probes[0].decisionChanged, true)
  const stable = resolutionCheck({ limits, base, time: base, space: base })
  const columns = ["minimum", "typical", "maximum"] as const
  const refined = resolutionCheck({ limits, base, time: close, space: base })
  for (const check of [refined, result]) {
    const [summary] = cornerExtremes(
      columns.map((corner) => {
        let selected = stable
        if (corner === "maximum") selected = check
        return {
          corner,
          result: {
            ...root.getOutput(),
            channelSimulations: [{ ...base, resolutionCheck: selected }],
          },
        }
      }),
    )
    assert.equal(summary.peak.volts, 0.798)
    if (check === refined) {
      assert.equal(summary.constantPattern?.volts, 0.8 - 0.799)
      assert.equal(summary.center?.corner, "maximum")
    }
    assert.equal(
      summary.constantPattern !== undefined,
      check.status === "stable",
    )
    assert.equal(summary.center !== undefined, check.status === "stable")
  }
})
