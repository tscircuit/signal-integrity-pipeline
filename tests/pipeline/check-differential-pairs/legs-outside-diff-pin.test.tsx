import { test } from "bun:test"
import assert from "node:assert/strict"
import { DdrClockPair } from "../../fixtures/ddr-clock-pair"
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
  "a clock pair whose driver legs IBIS [Diff Pin] does not list is one differential signal",
  async () => {
    const circuit = await renderCoreSignals(<DdrClockPair />)
    const sources = {
      "models/sprm552c.ibs": await loadVendorModel(vendorModels.am335x),
      "models/W631GG6MB-12.ibs": await loadVendorModel(vendorModels.ddr3),
    }
    const [prepared] = prepareChannelSimulations({ circuit, sources })
    const [clock] = prepared.driverReceiverChannels
    assert.equal(clock.name, "CLOCK")
    assert.ok("p_source_port_id" in clock.driver)
    assert.ok("p_source_port_id" in clock.receivers[0])
  },
)
