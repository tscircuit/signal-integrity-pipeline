import { test } from "bun:test"
import assert from "node:assert/strict"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { SharedSupplyCoupon } from "../../fixtures/shared-supply-coupon"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"
import { renderCoreSignals } from "../../support/core-render"

test.skipIf(
  !Bun.which("ngspice") ||
    !vendorAvailable(vendorModels.am335x.file) ||
    !vendorAvailable(vendorModels.ddr3.file),
)(
  "a declared supply leaves the die rails behind the package, off its voltage",
  async () => {
    const circuitJson = await renderCoreSignals(
      <SharedSupplyCoupon supplyVolts={1.425} />,
    )
    const solver = new RoutedPipelineSolver({
      input: {
        circuitJson,
        ibisSources: {
          "models/sprm552c.ibs": await loadVendorModel(vendorModels.am335x),
          "models/W631GG6MB-12.ibs": await loadVendorModel(vendorModels.ddr3),
        },
        ibisCorner: "minimum",
      },
      context: { runSolver: createNativeSolver(), progress: () => undefined },
    })
    await solver.solveAsync()
    const [{ compiled, capture }] = solver.getOutput().channelSimulations
    assert.doesNotMatch(compiled.deck, /^VDIE/m)
    const rails = capture.probes.filter((probe) =>
      probe.name.startsWith("DIE_RAIL_"),
    )
    assert.equal(rails.length, 2)
    const offsets = rails.flatMap((rail) =>
      rail.voltageLevels.map((volts) => Math.abs(volts - 1.425)),
    )
    assert.ok(Math.max(...offsets) > 1e-3)
  },
  120000,
)
