import { test } from "bun:test"
import assert from "node:assert/strict"
import { strobeBudget } from "../../../src"
import { strobeTiming } from "../../../src/pipeline/strobe-timing"
import { routedVisualFixture } from "../../fixtures/routed-visual"
import { strobeInput } from "../../fixtures/strobe-input"

test("the usable clock shift must satisfy both sides of every qualified capture", async () => {
  const { root } = await routedVisualFixture()
  const [channel] = root.getOutput().channelSimulations
  const strobe = strobeTiming(await strobeInput())!
  const [measurement] = channel.measurements
  const runs = [
    { minimumBeforeSeconds: 500e-12, minimumAfterSeconds: 400e-12 },
    { minimumBeforeSeconds: 600e-12, minimumAfterSeconds: 300e-12 },
  ].map((t) => ({
    ...channel,
    measurements: [{ ...measurement, strobe: { ...strobe, ...t } }],
  }))
  const input = {
    channels: runs,
    probe: measurement.name,
    setupSeconds: 500e-12,
    holdSeconds: 200e-12,
    uncertaintySeconds: 25e-12,
  }
  const result = strobeBudget(input)
  assert.equal(result.status, "evaluated")
  assert.ok(result.shiftSeconds)
  const first = { channelIndex: 0, probe: measurement.name }
  assert.deepEqual(result.limiting, {
    setup: first,
    hold: { channelIndex: 1, probe: measurement.name },
    voltage: first,
  })
  assert.equal(result.minimumDataMarginV, strobe.minimumDataMarginV)
  assert.equal(Math.round(result.setupSlackSeconds * 1e12), -25)
  assert.equal(Math.round(result.holdSlackSeconds * 1e12), 75)
  assert.equal(Math.round(result.shiftSeconds.earliest * 1e12), 25)
  assert.equal(Math.round(result.shiftSeconds.latest * 1e12), 75)
  const checked = {
    ...runs[1],
    resolutionCheck: {
      status: "stable" as const,
      thresholdV: 0.01,
      thresholdSeconds: 10e-12,
      outsideRailRange: false,
      probes: [
        {
          name: measurement.name,
          timeMaxDeltaV: 0,
          spaceMaxDeltaV: 0,
          maxSpreadV: 0,
          decisionChanged: false,
          commonStrobe: {
            ...strobe,
            minimumBeforeSeconds: 500e-12,
            minimumAfterSeconds: 300e-12,
          },
        },
      ],
    },
  }
  assert.equal(result.resolution, "unchecked")
  assert.deepEqual(strobeBudget({ ...input, channels: [checked] }), {
    ...result,
    resolution: "stable",
    limiting: { setup: first, hold: first, voltage: first },
  })
  assert.deepEqual(
    strobeBudget({
      ...input,
      channels: [
        {
          ...checked,
          resolutionCheck: { ...checked.resolutionCheck, status: "sensitive" },
        },
      ],
    }),
    { status: "unavailable", reason: "resolution" },
  )
  assert.deepEqual(
    strobeBudget({
      ...input,
      channels: [
        {
          ...checked,
          resolutionCheck: { ...checked.resolutionCheck, probes: [] },
        },
      ],
    }),
    { status: "unavailable", reason: "coverage" },
  )
  const other = { ...checked.resolutionCheck.probes[0], name: "OTHER" }
  assert.deepEqual(
    strobeBudget({
      ...input,
      channels: [
        {
          ...checked,
          resolutionCheck: { ...checked.resolutionCheck, probes: [other] },
        },
      ],
    }),
    { status: "unavailable", reason: "coverage" },
  )
  assert.deepEqual(strobeBudget({ ...input, channels: [checked, runs[0]] }), {
    status: "unavailable",
    reason: "coverage",
  })
  const invalid = {
    ...channel,
    measurements: [
      { ...measurement, strobe: { ...strobe, minimumDataMarginV: Number.NaN } },
    ],
  }
  assert.deepEqual(strobeBudget({ ...input, channels: [invalid] }), {
    status: "unavailable",
    reason: "strobe",
  })
  const closed = strobeBudget({ ...input, holdSeconds: 300e-12 })
  assert.equal(closed.status, "evaluated")
  assert.equal(closed.shiftSeconds, undefined)
  const outside = {
    ...channel,
    measurements: [
      {
        ...measurement,
        strobe,
        railRange: { lowV: 0, highV: 1, outside: true },
      },
    ],
  }
  assert.deepEqual(strobeBudget({ ...input, channels: [runs[0], outside] }), {
    status: "unavailable",
    reason: "rail-range",
  })
  assert.throws(() => strobeBudget({ ...input, uncertaintySeconds: -1 }), {
    code: "simulation_timing",
    subjects: [{ kind: "option", id: "uncertaintySeconds" }],
  })
})
