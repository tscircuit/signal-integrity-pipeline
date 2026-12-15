import { test } from "bun:test"
import assert from "node:assert/strict"
import { calculateRegionField } from "../../../src/rlgc/cross-section-field"
import { ddrDenseRegion } from "../../fixtures/ddr-dense-region"

test("a dense cut through routed DDR3 traces solves all 3596 planned panels", () => {
  const field = calculateRegionField({
    region: ddrDenseRegion,
    panelsPerEdge: 12,
    interfaceExtent: 24,
  })
  assert.equal(field.panelCount, 3596)
}, 60_000)
