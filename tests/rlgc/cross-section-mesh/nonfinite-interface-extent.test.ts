import { test } from "bun:test"
import assert from "node:assert/strict"
import { buildRegionPanels } from "../../../src/rlgc/cross-section-mesh"
import { partitionCrossSection } from "../../../src/rlgc/cross-section-regions"
import { crossSectionFixture } from "../../fixtures/cross-section"

test("rejects a nonfinite interface extent before creating panels", () => {
  const crossSection = crossSectionFixture({ kind: "stripline" })
  const [{ region }] = partitionCrossSection(crossSection)
  assert.throws(
    () =>
      buildRegionPanels({
        region,
        panelsPerEdge: 12,
        interfaceExtent: Number.POSITIVE_INFINITY,
      }),
    { code: "mesh_panel_limit", message: /Nonfinite interface extent/ },
  )
})
