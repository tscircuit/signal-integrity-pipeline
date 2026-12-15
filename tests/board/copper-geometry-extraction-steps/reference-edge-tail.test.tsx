import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticMaterials } from "../../../examples/synthetic-physics"
import { extractCopperGeometry } from "../../../src/board"
import {
  CopperTrace,
  copperExperiment,
  renderCopperGeometryBoard,
} from "../../fixtures/copper-geometry-board"

test("rejects a wire tail beyond the reference edge distance", async () => {
  const circuit = await renderCopperGeometryBoard({
    children: <CopperTrace name="Signal" />,
    reference: (
      <copperpour
        connectsTo="net.GND"
        layer="bottom"
        unbroken
        outline={[
          { x: -4, y: 0.2 },
          { x: 0.5, y: 0.2 },
          { x: 0.5, y: 1 },
          { x: -4, y: 1 },
        ]}
      />
    ),
  })
  assert.throws(
    () =>
      extractCopperGeometry({
        referenceEdgeLimitMm: 2,
        copperConductivitySm: syntheticMaterials.copperConductivitySm,
        circuit,
        copperScope: copperExperiment({ circuit }).scope,
      }),
    /no actual reference pour/,
  )
})
