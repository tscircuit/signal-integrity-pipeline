import { test } from "bun:test"
import assert from "node:assert/strict"
import { buildRegionPanels } from "../../../src/rlgc/cross-section-mesh"
import { ddrByteRegion } from "../../fixtures/ddr-byte-region"

test("a routed DDR3 data byte exceeds the region panel limit at the default resolution", () => {
  assert.throws(
    () =>
      buildRegionPanels({
        region: ddrByteRegion,
        panelsPerEdge: 12,
        interfaceExtent: 24,
      }),
    { code: "mesh_panel_limit", message: /at least 3078 requested/ },
  )
})
