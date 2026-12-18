import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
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
  "a declared supply holds the die rails ideal at its voltage",
  async () => {
    const circuitJson = await renderCoreSignals(
      <SharedSupplyCoupon supplyVolts={1.575} />,
    )
    const solver = new RoutedPipelineSolver({
      input: {
        ...syntheticPhysics,
        circuitJson,
        ibisSources: {
          "models/sprm552c.ibs": await loadVendorModel(vendorModels.am335x),
          "models/W631GG6MB-12.ibs": await loadVendorModel(vendorModels.ddr3),
        },
        ibisCorner: "maximum",
      },
      context: { runSolver: createNativeSolver(), progress: () => undefined },
    })
    await solver.solveAsync()
    const [{ compiled, capture }] = solver.getOutput().channelSimulations
    assert.match(compiled.deck, /^VDIE\d+ DIE\d+ 0 1\.575$/m)
    const rails = capture.probes.filter((probe) =>
      probe.name.startsWith("DIE_RAIL_"),
    )
    assert.ok(rails.length > 0)
    const offsets = rails.flatMap((rail) =>
      rail.voltageLevels.map((volts) => Math.abs(volts - 1.575)),
    )
    assert.ok(Math.max(...offsets) < 1e-6)
  },
  120000,
)
