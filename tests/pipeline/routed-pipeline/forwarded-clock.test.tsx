import { test } from "bun:test"
import assert from "node:assert/strict"
import { TwoTraceBoard } from "../../../examples/routed/two-trace-board"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"
import { renderCoreSignals } from "../../support/core-render"
import { withProbeAtReceiverDie } from "../../support/with-probe-at-receiver-die"

test.skipIf(
  process.env.SI_NATIVE_TESTS !== "1" ||
    !Bun.which("ngspice") ||
    !vendorAvailable(vendorModels.am335x.file) ||
    !vendorAvailable(vendorModels.ddr3.file),
)(
  "forwarded clock measures die data around actual clock crossings",
  async () => {
    const circuitJson = await renderCoreSignals(
      <TwoTraceBoard
        ddr-coupon
        forwarded-clock
        bit-rate="400Mbps"
        data-pattern="prbs7"
        duration-seconds={40e-9}
      />,
    )
    const ibisSources = {
      "models/sprm552c.ibs": await loadVendorModel(vendorModels.am335x),
      "models/W631GG6MB-12.ibs": await loadVendorModel(vendorModels.ddr3),
    }
    const solver = new RoutedPipelineSolver({
      input: {
        ...syntheticPhysics,
        circuitJson: withProbeAtReceiverDie({ circuitJson }),
        ibisSources,
        accuracy: "standard",
        ibisCorner: "typical",
        nearbyGapMm: 1,
      },
      context: { runSolver: createNativeSolver(), progress: () => undefined },
    })
    await solver.solveAsync()
    const [channel] = solver.getOutput().channelSimulations
    const timing = channel.measurements.find((m) => m.name === "DATA_0")?.strobe
    assert.equal(timing?.clockProbe, "STROBE_0")
    assert.equal(timing?.completeEdges, 14)
    assert.equal(timing?.ambiguousEdges, 0)
    assert.equal(timing?.missedEdges, 0)
    for (const t of [timing?.minimumBeforeSeconds, timing?.minimumAfterSeconds])
      assert.ok(t && t > 1.17e-9 && t < 1.21e-9)
  },
  120_000,
)
