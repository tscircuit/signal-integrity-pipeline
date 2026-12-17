import { test } from "bun:test"
import assert from "node:assert/strict"
import { receiverMargin } from "../../../src/pipeline/receiver-margin"
import { resolutionCheck } from "../../../src/pipeline/resolution-check"
import { routedVisualFixture } from "../../fixtures/routed-visual"

const limits = { mode: "checked", voltageV: 0.01, timeSeconds: 10e-12 } as const

test("a later center miss moves while the first and worst miss stays put", async () => {
  const { root } = await routedVisualFixture()
  const [plan] = root.experimentsAfter("TransientChannelSimulationPlanSolver")
  const drive = plan.controls[plan.id].stimuli[0]
  const [run] = root.getOutput().channelSimulations
  const times = [0, 0.5, 1, 1.5, 2, 2.5, 3].map((t) => t * 1e-9)
  // The first bit stays worst. Only the next two centers trade sides of Vinl.
  const [base, moved, same] = [
    [0.81, 0.802, 0.798],
    [0.81, 0.798, 0.802],
    [0.81, 0.804, 0.796],
  ].map(([first, second, third]) => {
    const values = [0, first, 0, second, 0, third, 0]
    const margin = receiverMargin({
      times,
      values,
      low: 0.8,
      high: 2,
      stimulus: {
        ...drive,
        start_time_ms: 0,
        initial_state: 0,
        bit_duration_ms: 1e-6,
        transmission_pattern: {
          ...drive.transmission_pattern,
          bits: "0",
          repeat: true,
        },
      },
    })
    assert.equal(margin?.sampledBits, 3)
    assert.equal(margin.missedCenters, 2)
    assert.ok(Math.abs(margin.worstCenterSeconds! - 0.5e-9) < 1e-18)
    return {
      ...run,
      compiled: { ...run.compiled, stepSeconds: 0.5e-9, durationSeconds: 3e-9 },
      capture: {
        ...run.capture,
        timestampsSeconds: times,
        probes: [{ ...run.capture.probes[0], voltageLevels: values }],
      },
      measurements: [{ ...run.measurements[0], margin }],
    }
  })
  assert.deepEqual(base.measurements[0].margin.missedCenterBits, [0, 1])
  assert.deepEqual(moved.measurements[0].margin.missedCenterBits, [0, 2])
  assert.deepEqual(same.measurements[0].margin.missedCenterBits, [0, 1])
  const control = resolutionCheck({ limits, base, time: same, space: base })
  assert.equal(control.status, "stable")
  assert.equal(control.probes[0].decisionChanged, false)
  for (const [time, space] of [
    [moved, base],
    [base, moved],
  ]) {
    const check = resolutionCheck({ limits, base, time, space })
    const [probe] = check.probes
    assert.ok(probe.maxSpreadV < check.thresholdV)
    assert.equal(probe.decisionChanged, true)
    assert.equal(check.status, "sensitive")
  }
})
