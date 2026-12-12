import { test } from "bun:test"
import assert from "node:assert/strict"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { DdrStrobe } from "../../fixtures/ddr-strobe"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"
import { renderCoreSignals } from "../../support/core-render"

test.skipIf(
  process.env.SI_NATIVE_TESTS !== "1" ||
    !Bun.which("ngspice") ||
    !vendorAvailable(vendorModels.am335x.file) ||
    !vendorAvailable(vendorModels.ddr3.file),
)(
  "800 Mbps differential strobe uses the receiver swing at the pin and die",
  async () => {
    const circuitJson = await renderCoreSignals(<DdrStrobe />)
    const ibisSources = {
      "models/sprm552c.ibs": await loadVendorModel(vendorModels.am335x),
      "models/W631GG6MB-12.ibs": await loadVendorModel(vendorModels.ddr3),
    }
    const solver = new RoutedPipelineSolver({
      input: {
        circuitJson,
        ibisSources,
        accuracy: "standard",
        ibisCorner: "typical",
        nearbyGapMm: 1,
      },
      context: { runSolver: createNativeSolver(), progress: () => undefined },
    })
    await solver.solveAsync()
    const [channel] = solver.getOutput().channelSimulations
    assert.deepEqual(
      channel.measurements.find((m) => m.name === "DIE_RAIL_0_0")?.railRange,
      { lowV: 1.425, highV: 1.575, outside: false },
    )
    for (const suffix of ["", "_DIE"]) {
      const clock = channel.measurements.find(
        (m) => m.name === `DQS_0${suffix}`,
      )
      assert.equal(clock?.guides?.low, -0.35)
      assert.equal(clock?.guides?.high, 0.35)
      assert.ok(clock?.margin?.sampledBits)
      const timing = channel.measurements.find(
        (m) => m.name === `DATA_0${suffix}`,
      )?.strobe
      assert.equal(timing?.clockProbe, `DQS_0${suffix}`)
      assert.equal(timing?.clockCheck, "differential-swing")
      assert.equal(timing?.differentialThresholdV, 0.35)
      assert.equal(timing?.completeEdges, 14)
      assert.equal(timing?.ambiguousEdges, 0)
      assert.equal(timing?.missedEdges, 0)
      for (const t of [
        timing?.minimumBeforeSeconds,
        timing?.minimumAfterSeconds,
      ])
        assert.ok(t && t > 0.3e-9 && t < 0.9e-9)
    }
  },
  120_000,
)
