import { test } from "bun:test"
import assert from "node:assert/strict"
import { SharedSupplyCoupon } from "../../fixtures/shared-supply-coupon"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"
import { renderCoreSignals } from "../../support/core-render"
import { prepareAtIbisCorner } from "../../support/prepare-at-ibis-corner"

test.skipIf(
  !vendorAvailable(vendorModels.am335x.file) ||
    !vendorAvailable(vendorModels.ddr3.file),
)(
  "a source that does not return to the channel ground does not set a disagreeing rail",
  async () => {
    const circuit = await renderCoreSignals(
      <SharedSupplyCoupon supplyVolts={1.425} supplyReturn="VTT" />,
    )
    const sources = {
      "models/sprm552c.ibs": await loadVendorModel(vendorModels.am335x),
      "models/W631GG6MB-12.ibs": await loadVendorModel(vendorModels.ddr3),
    }
    assert.throws(
      () => prepareAtIbisCorner({ circuit, sources, ibisCorner: "minimum" }),
      {
        code: "supply_reference",
        text: "Net VCC: .TX needs 1.35 V and .RX needs 1.425 V at the minimum IBIS corner; add a <voltagesource> to set it.",
      },
    )
  },
)
