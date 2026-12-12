import { test } from "bun:test"
import assert from "node:assert/strict"

import { DdrStrobe } from "../../fixtures/ddr-strobe"
import { plannedExperiment, renderSignals } from "../../fixtures/signal-render"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"

test.skipIf(
  !vendorAvailable(vendorModels.am335x.file) ||
    !vendorAvailable(vendorModels.ddr3.file),
)(
  "a split power reference identifies omitted parallel balls in the plan",
  async () => {
    const circuitJson = await renderSignals({
      tree: <DdrStrobe parallel splitReferences />,
      expectedErrors: ["pcb_port_not_connected_error"],
    })
    const ibisSources = {
      "models/sprm552c.ibs": await loadVendorModel(vendorModels.am335x),
      "models/W631GG6MB-12.ibs": await loadVendorModel(vendorModels.ddr3),
    }
    const plan = plannedExperiment({ circuitJson, ibisSources })
    assert.ok(
      plan.warnings.some(
        (w) => w.includes("G5") && w.includes("E5") && w.includes("F5"),
      ),
      plan.warnings.join("\n"),
    )
  },
)
