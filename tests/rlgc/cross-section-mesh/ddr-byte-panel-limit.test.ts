import { test } from "bun:test"
import assert from "node:assert/strict"
import { buildRegionPanels } from "../../../src/rlgc/cross-section-mesh"
import { ddrByteRegion } from "../../fixtures/ddr-byte-region"

test("a routed DDR3 data byte builds all 3328 planned panels", () => {
  const panels = buildRegionPanels({
    region: ddrByteRegion,
    panelsPerEdge: 12,
    interfaceExtent: 24,
  })
  assert.equal(panels.length, 3328)
})
