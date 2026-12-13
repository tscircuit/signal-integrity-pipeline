import { test } from "bun:test"
import assert from "node:assert/strict"
import { calculateRegionField } from "../../../src/rlgc/cross-section-field"
import { MIN_PANELS_PER_EDGE } from "../../../src/rlgc/cross-section-mesh-options"
import { DIELECTRIC_INTERFACE } from "../../../src/rlgc/cross-section-mesh-shared"
import { fitPanelBudget } from "../../../src/rlgc/fit-panel-budget"
import { planRegionEdges } from "../../../src/rlgc/plan-region-edges"
import { ddrDenseRegion } from "../../fixtures/ddr-dense-region"

test("a dense cut through routed DDR3 traces fits the region panel limit and still solves", () => {
  const mesh = {
    region: ddrDenseRegion,
    panelsPerEdge: 12,
    interfaceExtent: 24,
  }
  const planned = [...planRegionEdges(mesh)]
  const fitted = fitPanelBudget({ edges: planned, maxPanels: 3072 })
  assert.equal(
    fitted.reduce((sum, edge) => sum + edge.steps, 0),
    3072,
  )
  for (const [index, edge] of fitted.entries()) {
    if (edge.conductorIndex !== DIELECTRIC_INTERFACE)
      assert.equal(edge.steps, planned[index].steps)
    else
      assert.ok(
        edge.steps >= Math.min(planned[index].steps, MIN_PANELS_PER_EDGE),
      )
  }
  const field = calculateRegionField(mesh)
  assert.equal(field.panelCount, 3072)
}, 60_000)
