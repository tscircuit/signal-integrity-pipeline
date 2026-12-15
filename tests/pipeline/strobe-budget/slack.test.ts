import { test } from "bun:test"
import assert from "node:assert/strict"
import { strobeBudget } from "../../../src"
import type { RoutedChannelSimulationView } from "../../../src/pipeline"
import type { StrobeTiming } from "../../../src/pipeline/strobe-timing"
import { strobeTiming } from "../../../src/pipeline/strobe-timing"
import { routedVisualFixture } from "../../fixtures/routed-visual"
import { strobeInput } from "../../fixtures/strobe-input"

/** Two captures limited on opposite edges and a checked capture with their common window. */
interface Captures {
  input: Parameters<typeof strobeBudget>[0]
  strobe: StrobeTiming
  checked: RoutedChannelSimulationView &
    Required<Pick<RoutedChannelSimulationView, "resolutionCheck">>
}

/** Build fresh timing inputs from the same routed channel for each case. */
async function captures(): Promise<Captures> {
  const { root } = await routedVisualFixture()
  const [channel] = root.getOutput().channelSimulations
  const strobe = strobeTiming(await strobeInput())
  if (!strobe) throw new Error("Missing fixture strobe")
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
  const checked: Captures["checked"] = {
    ...runs[1],
    resolutionCheck: {
      status: "stable",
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
  return { input, strobe, checked }
}

test("the usable clock shift satisfies both sides of every qualified capture", async () => {
  const { input, strobe } = await captures()
  const result = strobeBudget(input)
  assert.equal(result.status, "evaluated")
  assert.ok(result.shiftSeconds)
  const first = { channelIndex: 0, probe: input.probe }
  assert.deepEqual(result.limiting, {
    setup: first,
    hold: { channelIndex: 1, probe: input.probe },
    voltage: first,
  })
  assert.equal(result.minimumDataMarginV, strobe.minimumDataMarginV)
  assert.equal(Math.round(result.setupSlackSeconds * 1e12), -25)
  assert.equal(Math.round(result.holdSlackSeconds * 1e12), 75)
  assert.equal(Math.round(result.shiftSeconds.earliest * 1e12), 25)
  assert.equal(Math.round(result.shiftSeconds.latest * 1e12), 75)
  assert.equal(result.resolution, "unchecked")
})

test("a stable resolution check uses the common strobe window", async () => {
  const { input, checked } = await captures()
  const result = strobeBudget(input)
  assert.equal(result.status, "evaluated")
  const first = { channelIndex: 0, probe: input.probe }
  assert.deepEqual(strobeBudget({ ...input, channels: [checked] }), {
    ...result,
    resolution: "stable",
    limiting: { setup: first, hold: first, voltage: first },
  })
})

test("sensitive resolution makes the budget unavailable", async () => {
  const { input, checked } = await captures()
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
})

test("a missing resolution probe leaves coverage incomplete", async () => {
  const { input, checked } = await captures()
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
})

test("a different probe cannot cover the requested measurement", async () => {
  const { input, checked } = await captures()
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
})

test("checked and unchecked captures cannot be combined", async () => {
  const { input, checked } = await captures()
  assert.deepEqual(
    strobeBudget({ ...input, channels: [checked, input.channels[0]] }),
    {
      status: "unavailable",
      reason: "coverage",
    },
  )
})

test("a non-finite voltage margin invalidates the strobe", async () => {
  const { input, strobe } = await captures()
  const [channel] = input.channels
  const [measurement] = channel.measurements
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
})

test("incompatible setup and hold limits leave no usable shift", async () => {
  const { input } = await captures()
  const closed = strobeBudget({ ...input, holdSeconds: 300e-12 })
  assert.equal(closed.status, "evaluated")
  assert.equal(closed.shiftSeconds, undefined)
})

test("a voltage outside the rails disqualifies the combined budget", async () => {
  const { input, strobe } = await captures()
  const [channel] = input.channels
  const [measurement] = channel.measurements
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
  assert.deepEqual(
    strobeBudget({ ...input, channels: [input.channels[0], outside] }),
    {
      status: "unavailable",
      reason: "rail-range",
    },
  )
})

test("negative timing uncertainty identifies the invalid option", async () => {
  const { input } = await captures()
  assert.throws(() => strobeBudget({ ...input, uncertaintySeconds: -1 }), {
    code: "simulation_timing",
    subjects: [{ kind: "option", id: "uncertaintySeconds" }],
  })
})
