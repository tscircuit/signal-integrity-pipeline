import { test } from "bun:test"
import assert from "node:assert/strict"
import { cornerExtremes } from "../../../src/pipeline/corner-extremes"
import { resolutionCheck } from "../../../src/pipeline/resolution-check"
import { routedVisualFixture } from "../../fixtures/routed-visual"

const limits = { mode: "checked", voltageV: 0.01, timeSeconds: 10e-12 } as const

test("a clock-relative change above one percent of a bit invalidates stable voltage comparisons", async () => {
  const { root } = await routedVisualFixture()
  const [run] = root.getOutput().channelSimulations
  const [base, time, space] = [0.4, 0.38, 0.405].map((t) => ({
    ...run,
    compiled: { ...run.compiled, stepSeconds: run.compiled.durationSeconds },
    capture: {
      ...run.capture,
      timestampsSeconds: [0, run.compiled.durationSeconds],
      probes: [{ ...run.capture.probes[0], voltageLevels: [0, 1] }],
    },
    measurements: [
      {
        ...run.measurements[0],
        strobe: {
          clockProbe: "STROBE_0",
          clockCheck: "logic-bands" as const,
          periodSeconds: 1e-9,
          completeEdges: 4,
          missedEdges: 0,
          ambiguousBits: [],
          missedBits: [],
          ambiguousEdges: 0,
          minimumDataMarginV: t,
          minimumBeforeSeconds: t * 1e-9,
          minimumAfterSeconds: 0.42e-9,
        },
      },
    ],
  }))
  const [fast, slow] = [0.2, 0.3].map((delay) => ({
    ...base,
    measurements: base.measurements.map((m) => ({
      ...m,
      strobe: {
        ...m.strobe,
        minimumClockDelaySeconds: delay * 1e-9,
        maximumClockDelaySeconds: delay * 1e-9 + 5e-12,
        peakToPeakClockDelaySeconds: 5e-12,
      },
    })),
  }))
  const drift = resolutionCheck({ limits, base: fast, time: slow, space: fast })
  assert.equal(drift.status, "sensitive")
  const combined = drift.probes[0].commonStrobe
  assert.equal(combined?.minimumClockDelaySeconds, 0.2 * 1e-9)
  assert.equal(combined?.maximumClockDelaySeconds, 0.3 * 1e-9 + 5e-12)
  assert.equal(combined?.peakToPeakClockDelaySeconds, 5e-12)
  const [a, b] = [1, 3].map((bit) => ({
    ...base,
    measurements: base.measurements.map((m) => ({
      ...m,
      strobe: {
        ...m.strobe,
        missedEdges: 1,
        missedBits: [bit],
        minimumBeforeSeconds: undefined,
        minimumAfterSeconds: undefined,
      },
    })),
  }))
  assert.equal(
    resolutionCheck({ limits, base: a, time: b, space: a }).status,
    "sensitive",
  )
  const [early, late] = [base, time].map((run) => ({
    ...run,
    measurements: run.measurements.map((m) => ({
      ...m,
      strobe: {
        ...m.strobe,
        truncatedAfter: true as const,
        minimumAfterSeconds: undefined,
      },
    })),
  }))
  assert.equal(
    resolutionCheck({ limits, base: early, time: late, space: early }).status,
    "sensitive",
  )
  const [small, large] = [0.2, 0.35].map((differentialThresholdV) => ({
    ...base,
    measurements: base.measurements.map((m) => ({
      ...m,
      strobe: {
        ...m.strobe,
        clockCheck: "differential-swing" as const,
        differentialThresholdV,
      },
    })),
  }))
  const mismatch = resolutionCheck({
    limits,
    base: small,
    time: large,
    space: small,
  })
  assert.equal(mismatch.status, "sensitive")
  assert.equal(mismatch.probes[0].commonStrobe, undefined)
  const drop = {
    ...base,
    measurements: base.measurements.map((m) => ({
      ...m,
      strobe: { ...m.strobe, minimumDataMarginV: 0.37 },
    })),
  }
  const changed = resolutionCheck({ limits, base, time: drop, space: base })
  assert.equal(changed.status, "sensitive")
  assert.equal(changed.probes[0].commonStrobe?.minimumDataMarginV, 0.37)
  const check = resolutionCheck({ limits, base, time, space })
  assert.equal(check.status, "sensitive")
  assert.equal(check.probes[0].timeMaxDeltaV, 0)
  assert.equal(check.probes[0].commonStrobe?.minimumBeforeSeconds, 0.38 * 1e-9)
  assert.equal(
    resolutionCheck({ limits, base, time: base, space }).status,
    "stable",
  )

  const excursion = {
    ...space,
    measurements: space.measurements.map((m) => ({
      ...m,
      railRange: { lowV: 1.425, highV: 1.575, outside: true },
    })),
  }
  const screened = resolutionCheck({
    limits,
    base,
    time: base,
    space: excursion,
  })
  assert.equal(screened.status, "stable")
  assert.equal(screened.outsideRailRange, true)
  assert.equal(screened.probes[0].commonStrobe, undefined)
  const corners = ["minimum", "typical", "maximum"] as const
  const results = corners.map((corner) => ({
    corner,
    result: { ...root.getOutput(), channelSimulations: [base] },
  }))
  assert.ok(cornerExtremes(results)[0].commonStrobe)
  for (const channel of [excursion, { ...base, resolutionCheck: screened }]) {
    const [row] = cornerExtremes(
      results.map((run) => {
        if (run.corner !== "maximum") return run
        return {
          ...run,
          result: { ...run.result, channelSimulations: [channel] },
        }
      }),
    )
    assert.equal(row.outsideRailRange, true)
    assert.equal(row.commonStrobe, undefined)
    assert.ok(row.peak)
  }
})
