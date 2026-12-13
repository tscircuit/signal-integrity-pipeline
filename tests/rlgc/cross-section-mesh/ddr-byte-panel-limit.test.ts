import { test } from "bun:test"
import assert from "node:assert/strict"
import { buildRegionPanels } from "../../../src/rlgc/cross-section-mesh"
import { DIELECTRIC_INTERFACE } from "../../../src/rlgc/cross-section-mesh-shared"
import { planRegionEdges } from "../../../src/rlgc/plan-region-edges"
import { ddrByteRegion } from "../../fixtures/ddr-byte-region"

test("a routed DDR3 data byte fits the region panel limit by coarsening only its dielectric interfaces", () => {
  const mesh = { region: ddrByteRegion, panelsPerEdge: 12, interfaceExtent: 24 }
  const panels = buildRegionPanels(mesh)
  assert.ok(panels.length <= 3072)
  const planned = [...planRegionEdges(mesh)]
  assert.equal(
    planned.reduce((sum, edge) => sum + edge.steps, 0),
    3328,
  )
  const plannedConductorPanels = planned
    .filter((edge) => edge.conductorIndex !== DIELECTRIC_INTERFACE)
    .reduce((sum, edge) => sum + edge.steps, 0)
  assert.equal(
    panels.filter((panel) => panel.conductorIndex !== DIELECTRIC_INTERFACE)
      .length,
    plannedConductorPanels,
  )
})
