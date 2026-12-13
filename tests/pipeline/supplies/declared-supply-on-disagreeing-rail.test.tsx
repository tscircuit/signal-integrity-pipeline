import { test } from "bun:test"
import assert from "node:assert/strict"
import { withIbisCorner } from "../../../src/pipeline/with-ibis-corner"
import { SharedSupplyCoupon } from "../../fixtures/shared-supply-coupon"
import { prepareChannelSimulations } from "../../fixtures/signal-render"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"
import { renderCoreSignals } from "../../support/core-render"

test.skipIf(
  !vendorAvailable(vendorModels.am335x.file) ||
    !vendorAvailable(vendorModels.ddr3.file),
)(
  "a declared supply is rejected on a rail whose IBIS models disagree at the minimum corner",
  async () => {
    const circuit = await renderCoreSignals(
      <SharedSupplyCoupon supplyVolts={1.425} />,
    )
    const sources = {
      "models/sprm552c.ibs": await loadVendorModel(vendorModels.am335x),
      "models/W631GG6MB-12.ibs": await loadVendorModel(vendorModels.ddr3),
    }
    assert.throws(
      () =>
        prepareChannelSimulations({
          circuit: withIbisCorner({
            circuitJson: circuit,
            ibisCorner: "minimum",
          }),
          sources,
        }),
      /shared reference has incompatible IBIS minimum voltages/,
    )
  },
)
