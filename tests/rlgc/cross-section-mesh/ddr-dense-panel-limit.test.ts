import { test } from "bun:test"
import assert from "node:assert/strict"
import { buildRegionPanels } from "../../../src/rlgc/cross-section-mesh"
import { ddrDenseRegion } from "../../fixtures/ddr-dense-region"

test("a dense cut through routed DDR3 traces exceeds the region panel limit at the default resolution", () => {
  assert.throws(
    () =>
      buildRegionPanels({
        region: ddrDenseRegion,
        panelsPerEdge: 12,
        interfaceExtent: 24,
      }),
    { code: "mesh_panel_limit", message: /panel limit of 3072/ },
  )
})
