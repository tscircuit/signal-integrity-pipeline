import { test } from "bun:test"
import assert from "node:assert/strict"
import type { IbisConversionMetadata } from "@tscircuit/ibis-to-spice"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { DdrStrobe } from "../../fixtures/ddr-strobe"
import { renderSignals } from "../../fixtures/signal-render"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"
import { withProbeAtReceiverDie } from "../../support/with-probe-at-receiver-die"

test.skipIf(
  process.env.SI_NATIVE_TESTS !== "1" ||
    !Bun.which("ngspice") ||
    !vendorAvailable(vendorModels.am335x.file) ||
    !vendorAvailable(vendorModels.ddr3.file),
)(
  "parallel power and ground balls reach separate physical package branches",
  async () => {
    const circuitJson = await renderSignals({
      tree: <DdrStrobe parallel />,
      expectedErrors: ["pcb_port_not_connected_error"],
    })
    const ibisSources = {
      "models/sprm552c.ibs": await loadVendorModel(vendorModels.am335x),
      "models/W631GG6MB-12.ibs": await loadVendorModel(vendorModels.ddr3),
    }
    const solver = new RoutedPipelineSolver({
      input: {
        circuitJson: withProbeAtReceiverDie({ circuitJson }),
        ibisSources,
        accuracy: "standard",
        ibisCorner: "typical",
        nearbyGapMm: 1,
        supplyImpedance: { resistanceOhms: 0, inductanceH: 0 },
      },
      context: { runSolver: createNativeSolver(), progress: () => undefined },
    })
    await solver.solveAsync()
    const [channel] = solver.getOutput().channelSimulations
    const assembly = channel.compiled.evidence.assembly as {
      metadata: IbisConversionMetadata
    }[]
    const counts = assembly.map(({ metadata }) =>
      metadata.packageRails?.railPins.map(
        (pin) => pin.physicalBranches?.length,
      ),
    )
    assert.deepEqual(counts, [
      [38, 7],
      [9, 9],
    ])
    const tx = channel.measurements.find((m) => m.name === "DIE_RAIL_0_0")!
    const rx = channel.measurements.find((m) => m.name === "DIE_RAIL_1_0")!
    assert.ok(tx.minimumV > 1.15 && tx.minimumV < 1.3)
    assert.equal(tx.railRange?.outside, true)
    assert.equal(rx.railRange?.outside, false)
    const timing = channel.measurements.find((m) => m.name === "DATA_0")?.strobe
    assert.ok(
      timing?.minimumDataMarginV &&
        timing.minimumDataMarginV > 0.32 &&
        timing.minimumDataMarginV < 0.36,
    )
  },
  120_000,
)
