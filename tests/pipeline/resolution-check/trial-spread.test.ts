import { test } from "bun:test"
import assert from "node:assert/strict"
import { resolutionCheck } from "../../../src/pipeline/resolution-check"
import { routedVisualFixture } from "../../fixtures/routed-visual"

const limits = { mode: "checked", voltageV: 0.01, timeSeconds: 10e-12 } as const

test("opposite 6 mV changes give a 12 mV spread at an adaptive knot", async () => {
  const { root } = await routedVisualFixture()
  const [run] = root.getOutput().channelSimulations
  const [probe] = run.capture.probes
  const duration = run.compiled.durationSeconds
  const [base, time, space] = [0, 0.006, -0.006].map((delta, i) => {
    const positions = [
      [0, 1],
      [0, 0.5, 1],
      [0, 0.25, 0.75, 1],
    ][i]
    return {
      ...run,
      compiled: { ...run.compiled, stepSeconds: duration },
      capture: {
        ...run.capture,
        timestampsSeconds: positions.map((t) => t * duration),
        probes: [
          {
            ...probe,
            voltageLevels: positions.map((t) => {
              if (t === 0 || t === 1) return 0
              return delta
            }),
          },
        ],
      },
    }
  })
  const check = resolutionCheck({ limits, base, time, space })
  assert.equal(check.status, "sensitive")
  assert.equal(
    resolutionCheck({
      limits: { ...limits, voltageV: 0.012 },
      base,
      time,
      space,
    }).status,
    "stable",
  )
  assert.equal(check.probes[0].timeMaxDeltaV, 0.006)
  assert.equal(check.probes[0].spaceMaxDeltaV, 0.006)
  assert.equal(check.probes[0].maxSpreadV, 0.012)
})
