import { test } from "bun:test"
import assert from "node:assert/strict"
import { calculateRegionField } from "../../../src/rlgc/cross-section-field"
import { ddrByteRegion } from "../../fixtures/ddr-byte-region"

test("a coarsened DDR3 data byte mesh keeps the capacitance of a narrower mesh within the limit", () => {
  const coarsened = calculateRegionField({
    region: ddrByteRegion,
    panelsPerEdge: 12,
    interfaceExtent: 24,
  })
  const narrower = calculateRegionField({
    region: ddrByteRegion,
    panelsPerEdge: 12,
    interfaceExtent: 12,
  })
  assert.ok(narrower.panelCount < coarsened.panelCount)
  const expected = narrower.capacitanceFaradsPerMeter
  for (const [i, row] of coarsened.capacitanceFaradsPerMeter.entries())
    for (const [j, capacitance] of row.entries()) {
      const scale = Math.abs(expected[i][i])
      assert.ok(Math.abs(capacitance - expected[i][j]) < 5e-4 * scale)
    }
}, 60_000)
