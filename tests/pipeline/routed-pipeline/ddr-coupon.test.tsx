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
  "DDR3 two-trace pseudo-random binary sequence shares a die sampling window across nine solves",
  async () => {
    const circuitJson = await renderCoreSignals(
      <TwoTraceBoard
        ddr-coupon
        bit-rate="400Mbps"
        data-pattern="prbs7"
        duration-seconds={40e-9}
      />,
    )
    const ibisSources = {
      "models/sprm552c.ibs": await loadVendorModel(vendorModels.am335x),
      "models/W631GG6MB-12.ibs": await loadVendorModel(vendorModels.ddr3),
    }
    const { runs, extremes } = await RoutedPipelineSolver.sweepIbisCorners({
      input: {
        ...syntheticPhysics,
        circuitJson: withProbeAtReceiverDie({ circuitJson }),
        ibisSources,
        accuracy: { mode: "checked", voltageV: 0.01, timeSeconds: 25e-12 },
        nearbyGapMm: 1,
      },
      context: { runSolver: createNativeSolver(), progress: () => undefined },
    })
    const die = extremes.find((p) => p.name === "DATA_0")?.commonWindow
    assert.equal(die?.completeBits, 15)
    assert.ok(die!.widthSeconds > 1.85e-9 && die!.widthSeconds < 1.97e-9)
    for (const { result } of runs) {
      const [channel] = result.channelSimulations
      assert.equal(channel.resolutionCheck?.status, "stable")
      const probe = channel.resolutionCheck.probes.find(
        (p) => p.name === "DATA_0",
      )
      assert.ok(probe?.commonWindow)
      assert.ok(probe.commonWindow.widthSeconds > die!.widthSeconds)
      const data = channel.measurements.find((p) => p.name === "DATA_0")
      assert.equal(data?.margin?.sampledBits, 16)
      assert.equal(data?.margin?.missedCenters, 0)
      assert.ok(
        data?.guides &&
          data.guides.highEntries > 1 &&
          data.guides.lowEntries > 1,
      )
    }
  },
  360_000,
)
