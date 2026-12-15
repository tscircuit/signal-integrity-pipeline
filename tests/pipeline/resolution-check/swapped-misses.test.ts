import { test } from "bun:test"
import assert from "node:assert/strict"
import { receiverMargin } from "../../../src/pipeline/receiver-margin"
import { resolutionCheck } from "../../../src/pipeline/resolution-check"
import { routedVisualFixture } from "../../fixtures/routed-visual"

const limits = { mode: "checked", voltageV: 0.01, timeSeconds: 10e-12 } as const

test("one miss in a different bit is sensitive below the voltage screen", async () => {
  const { root } = await routedVisualFixture()
  const [run] = root.getOutput().channelSimulations
  const [plan] = root.experimentsAfter("TransientChannelSimulationPlanSolver")
  const drive = plan.controls[plan.id].stimuli[0]
  const times = [0, 0.5e-9, 1e-9, 1.5e-9, 2e-9]
  const [base, time] = [0.002, -0.002].map((delta) => {
    const values = [0, 0.8 + delta, 0, 0.8 - delta, 0]
    const margin = receiverMargin({
      stimulus: {
        ...drive,
        bit_duration_ms: 1e-6,
        start_time_ms: 0,
        initial_state: 0,
        transmission_pattern: {
          ...drive.transmission_pattern,
          bits: "0",
          repeat: true,
        },
      },
      times,
      values,
      low: 0.8,
      high: 2,
    })
    assert.equal(margin?.missedCenters, 1)
    return {
      ...run,
      compiled: { ...run.compiled, durationSeconds: 2e-9, stepSeconds: 0.5e-9 },
      capture: {
        ...run.capture,
        timestampsSeconds: times,
        probes: [{ ...run.capture.probes[0], voltageLevels: values }],
      },
      measurements: [{ ...run.measurements[0], margin }],
    }
  })
  assert.deepEqual(base.measurements[0].margin.missedCenterBits, [0])
  assert.deepEqual(time.measurements[0].margin.missedCenterBits, [1])
  assert.equal(
    resolutionCheck({ limits, base, time: base, space: base }).status,
    "stable",
  )
  const result = resolutionCheck({ limits, base, time, space: base })
  assert.ok(result.probes[0].maxSpreadV < result.thresholdV)
  assert.equal(result.status, "sensitive")
  assert.equal(result.probes[0].decisionChanged, true)
})
