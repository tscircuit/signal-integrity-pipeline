import { test } from "bun:test"
import assert from "node:assert/strict"
import { receiverMargin } from "../../../src/pipeline/receiver-margin"
import { resolutionCheck } from "../../../src/pipeline/resolution-check"
import { routedVisualFixture } from "../../fixtures/routed-visual"

const limits = { mode: "checked", voltageV: 0.01, timeSeconds: 10e-12 } as const

test("a slow threshold crossing moves the common window despite only four millivolts of change", async () => {
  const { root } = await routedVisualFixture()
  const [plan] = root.experimentsAfter("TransientChannelSimulationPlanSolver")
  const drive = plan.controls[plan.id].stimuli[0]
  const [run] = root.getOutput().channelSimulations
  const [probe] = run.capture.probes
  const times = [0, 1, 1.1, 1.2, 1.4, 1.6, 2, 3].map((t) => t * 1e-9)
  const [base, time] = [0, 0.004].map((delta) => {
    const values = [0, 0, 1.4, 1.99 + delta, 2.01 + delta, 3, 3, 3]
    const margin = receiverMargin({
      times,
      values,
      low: 1,
      high: 2,
      stimulus: {
        ...drive,
        start_time_ms: 0,
        bit_duration_ms: 1e-6,
        transmission_pattern: {
          ...drive.transmission_pattern,
          bits: "011",
          repeat: false,
        },
      },
    })
    return {
      ...run,
      compiled: { ...run.compiled, stepSeconds: 1e-9, durationSeconds: 3e-9 },
      capture: {
        ...run.capture,
        timestampsSeconds: times,
        probes: [{ ...probe, voltageLevels: values }],
      },
      measurements: [{ ...run.measurements[0], margin }],
    }
  })
  const check = resolutionCheck({ limits, base, time, space: base })
  assert.ok(check.probes[0].timeMaxDeltaV < 0.005)
  assert.ok(Math.abs(check.probes[0].windowLossSeconds! - 40e-12) < 1e-18)
  assert.equal(check.status, "sensitive")
  assert.equal(
    resolutionCheck({
      limits: { ...limits, timeSeconds: 50e-12 },
      base,
      time,
      space: base,
    }).status,
    "stable",
  )
})
