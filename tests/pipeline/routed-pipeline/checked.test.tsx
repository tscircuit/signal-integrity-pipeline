import { test } from "bun:test"
import assert from "node:assert/strict"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { renderTwoTracePlanInput } from "../../fixtures/two-trace-plan-input"
import { vendorAvailable } from "../../fixtures/vendor-models"

test.skipIf(!Bun.which("ngspice") || !vendorAvailable("sn74lvc1g04.ibs"))(
  "checked separates time and space sensitivity on a switching receiver",
  async () => {
    const input = await renderTwoTracePlanInput({
      props: {
        "bit-rate": "100Mbps",
        "duration-seconds": 18e-9,
        "data-pattern": "01",
      },
    })
    const solver = new RoutedPipelineSolver({
      input: {
        ...input,
        accuracy: { mode: "checked", voltageV: 0.01, timeSeconds: 100e-12 },
      },
      context: { runSolver: createNativeSolver(), progress: () => undefined },
    })
    await solver.solveAsync()
    const { channelSimulations, files } = solver.getOutput()
    assert.equal(channelSimulations.length, 1)
    const [base, time, space] = solver.experimentsAfter(
      "ChannelTransientAnalysisSolver",
    )
    const diffusion = base.deck!.evidence.plane_diffusion_seconds
    assert.ok(Number(diffusion) > 0)
    assert.equal(space.deck!.evidence.plane_diffusion_seconds, diffusion)
    assert.match(base.deck!.deck, /RARC[P]\d+sheet0 /)
    assert.equal(time.deck!.stepSeconds, base.deck!.stepSeconds / 2)
    assert.equal(time.deck!.evidence.cells, base.deck!.evidence.cells)
    assert.equal(space.deck!.stepSeconds, base.deck!.stepSeconds)
    assert.ok(
      Number(space.deck!.evidence.cells) > Number(base.deck!.evidence.cells),
    )
    const check = channelSimulations[0].resolutionCheck!
    assert.equal(check.probes.length, base.capture!.probes.length)
    assert.ok(
      check.probes.some((p) => p.timeMaxDeltaV > 0 && p.spaceMaxDeltaV > 0),
    )
    assert.ok(
      Object.keys(files).some((f) => f.endsWith("/resolution-check.json")),
    )
  },
  60000,
)
