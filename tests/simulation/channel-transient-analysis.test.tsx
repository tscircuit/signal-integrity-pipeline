import { test } from "bun:test"
import assert from "node:assert/strict"
import { Diagnostic } from "../../src"
import type { Deck } from "../../src/model"
import { formatSpiceVectors } from "../../src/observation"
import { ChannelTransientAnalysisSolver } from "../../src/simulation"
import { routedRequest } from "../../src/simulation/routed-request"
import type { RunSolver, SolverResult } from "../../src/solver"
import { fixtureExperiment } from "../fixtures/routed-copper"

const compiled: Deck = {
  simulationPcbTransientChannelSimulationId: "test",
  name: "test",
  deck: "test",
  requestSha256: "test-request",
  durationSeconds: 1e-9,
  stepSeconds: 1e-11,
  evidence: {},
  probes: [
    {
      name: "VICTIM",
      column: 1,
      simulationVoltageProbeId: "p",
      signalSourceId: "port",
      referenceSourceId: null,
      signalNode: "n1",
      referenceNode: "0",
    },
  ],
}

interface ResponseOptions {
  timesSeconds?: number[]
  values?: number[]
  stdout?: string
}

/** Synthetic protocol fixture with nonuniform timestamps. */
function response({
  timesSeconds = [0, 2e-10, 1e-9],
  values = [0, 0.3, 0.1],
  stdout = "",
}: ResponseOptions = {}): SolverResult {
  const raw = formatSpiceVectors([
    { name: "time", type: "time", values: timesSeconds },
    { name: "v(n1)", type: "voltage", values },
  ])
  return { stdout, stderr: "", files: { "waveform.raw": raw } }
}

/** Inject one synthetic response for parser and lifecycle checks. */
function solver(runSolver: RunSolver): ChannelTransientAnalysisSolver {
  return new ChannelTransientAnalysisSolver({
    experiment: {
      ...fixtureExperiment({
        circuitJson: [],
        copperScope: {
          nearbyGapMm: 1,
          channelPcbTraceIds: [],
          extractedPcbTraceIds: [],
          extractedPcbViaIds: [],
          referencePcbCopperPourIds: [],
          nearbyRailPcbTraceIds: [],
          extractedSourceIds: [],
        },
      }),
      deck: compiled,
    },
    context: { runSolver, progress: (): void => undefined },
  })
}

test("only steps asynchronously", () => {
  const stage = solver(async () => response())
  assert.throws(() => stage.step(), /requires stepAsync/)
})

test("withholds output before solving", () => {
  const stage = solver(async () => response())
  assert.throws(() => stage.getOutput(), /incomplete/)
})

test("invokes the expected request exactly once", async () => {
  let calls = 0
  const stage = solver(async (request) => {
    calls++
    assert.deepEqual(request, routedRequest(compiled))
    await new Promise<void>((resolve) => setImmediate(resolve))
    return response()
  })
  await stage.stepAsync()
  await stage.stepAsync()
  assert.equal(calls, 1)
  assert.equal(stage.iterations, 1)
})

test("preserves adaptive timestamps and voltages", async () => {
  const stage = solver(async () => response())
  await stage.stepAsync()
  const output = stage.getOutput()
  assert.deepEqual(output.capture!.timestampsSeconds, [0, 2e-10, 1e-9])
  assert.deepEqual(output.capture!.probes[0].voltageLevels, [0, 0.3, 0.1])
})

test("marks complete captures as candidates", async () => {
  const stage = solver(async () => response())
  await stage.stepAsync()
  assert.equal(
    stage.getOutput().capture!.qualification,
    "candidate-unqualified",
  )
})

test("keeps the solver request artifact", async () => {
  const stage = solver(async () => response())
  await stage.stepAsync()
  assert.ok(
    stage
      .getArtifacts()
      .some(
        (artifact) =>
          artifact.owner === "solver" &&
          artifact.path.endsWith("ngspice.request.json"),
      ),
  )
})

/** Adjust the synthetic waveform while retaining the rest of the response. */
function replaceWaveform({
  search,
  replacement,
}: {
  search: string
  replacement: string
}): SolverResult {
  const result = response()
  const raw = result.files["waveform.raw"].replace(search, replacement)
  return { ...result, files: { "waveform.raw": raw } }
}

/** A rejected run must enter the failure state with no published capture. */
function assertFailed(stage: ChannelTransientAnalysisSolver): void {
  assert.equal(stage.failed, true)
  assert.throws(() => stage.getOutput(), /incomplete/)
}

test("rejects a truncated capture", async () => {
  const stage = solver(async () =>
    response({ timesSeconds: [0, 5e-10], values: [0, 1] }),
  )
  await assert.rejects(
    stage.solveAsync(),
    /simulation_duration: .*did not complete/,
  )
  assertFailed(stage)
})

test("rejects a capture that starts late", async () => {
  const stage = solver(async () =>
    response({ timesSeconds: [5e-10, 1e-9], values: [0, 1] }),
  )
  await assert.rejects(
    stage.solveAsync(),
    /simulation_start: .*omits the beginning/,
  )
  assertFailed(stage)
})

test("ngspice echoes a valid circuit title containing the word error", async () => {
  const stage = solver(async () =>
    response({ stdout: "Circuit: error budget" }),
  )
  await stage.solveAsync()
  assert.equal(stage.getOutput().capture?.timestampsSeconds.at(-1), 1e-9)
})

test("nonzero status rejects even with a complete waveform and empty logs", async () => {
  const stage = solver(async () => ({ ...response(), exitCode: 1 }))
  await assert.rejects(stage.solveAsync(), {
    code: "native_solver",
    upstream: { source: "ngspice", code: 1 },
  })
  assertFailed(stage)
})

test("rejects a missing probe vector", async () => {
  const stage = solver(async () =>
    replaceWaveform({ search: "v(n1)", replacement: "v(other)" }),
  )
  await assert.rejects(stage.solveAsync(), /Missing ngspice vector/)
  assertFailed(stage)
})

test("rejects a nonfinite probe value", async () => {
  const stage = solver(async () =>
    replaceWaveform({ search: "0.3", replacement: "NaN" }),
  )
  await assert.rejects(stage.solveAsync(), /finite/)
  assertFailed(stage)
})

test("withholds capture after an engine failure", async () => {
  const stage = solver(async () => {
    throw new Error("engine unavailable")
  })
  await assert.rejects(stage.solveAsync(), /unavailable/)
  assertFailed(stage)
})

import { routeTones } from "../../src/board"
import {
  assertPlanDrawingSnapshot,
  routedVisualFixture,
} from "../fixtures/routed-visual"

test("live stage uses the shared waveform atlas for completed samples and failure diagnostics", async () => {
  const { root } = await routedVisualFixture()
  const stage = root.getSolver<ChannelTransientAnalysisSolver>(
    "ChannelTransientAnalysisSolver",
  )!
  assertPlanDrawingSnapshot({
    drawing: stage.visualize(),
    module: "simulation",
    name: "channel-transient-analysis",
  })
  const curves = stage
    .visualize()
    .lines!.filter((line) => line.layer === "waveform")
  assert.deepEqual(
    curves.map((line) => [line.label, Boolean(line.strokeDash)]),
    [
      ["VICTIM", true],
      ["DATA", false],
      ["VICTIM", false],
    ],
    "near-end probes are dashed and drawn underneath",
  )
  assert.equal(
    new Set(curves.map((line) => line.strokeColor)).size,
    2,
    "curves take their net colour",
  )
  assert.ok(
    stage.visualize().texts!.every((text) => / (V|ns)$/.test(text.text)),
    "only axis ticks are written",
  )
  assert.deepEqual(
    root
      .experimentsAfter("ChannelTransientAnalysisSolver")[0]
      .capture!.probes.map((probe) => probe.name)
      .slice(0, 3),
    ["DATA_0", "VICTIM_0", "VICTIM_1"],
  )
  const pending = solver(async () => response())
  assert.equal(
    pending.visualize().lines!.filter((line) => line.layer === "waveform")
      .length,
    0,
    "no curves before ngspice returns",
  )
  const failed = solver(async () => {
    throw new Diagnostic("solver", "native_solver", "rejected")
  })
  await assert.rejects(failed.solveAsync(), { code: "native_solver" })
  assert.ok(
    failed
      .visualize()
      .polygons!.some((edge) => edge.stroke === routeTones.failure),
    "the plot pane is outlined red",
  )
})
