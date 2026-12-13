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
  "a rail whose IBIS models disagree at the minimum corner needs a declared supply",
  async () => {
    const circuit = await renderCoreSignals(<SharedSupplyCoupon />)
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
      {
        message:
          "Net VCC: .TX needs 1.35 V and .RX needs 1.425 V at the minimum IBIS corner; add a <voltagesource> to set it.",
      },
    )
  },
)
