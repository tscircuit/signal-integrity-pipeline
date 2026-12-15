import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../../examples/synthetic-physics"
import { extractCopperGeometry } from "../../../../src/board"
import { roundWireCoordinate } from "../../../../src/board/copper/round-wire-coordinate"
import {
  CopperTrace,
  copperExperiment,
  renderCopperGeometryBoard,
} from "../../../fixtures/copper-geometry-board"

test("rounds a slightly negative boundary to unsigned zero", async () => {
  const circuit = await renderCopperGeometryBoard({
    children: (
      <CopperTrace
        name="Signal"
        startX={-1e-6}
        startY={1}
        endX={4.02}
        endY={1.000004}
      />
    ),
  })
  const { wires } = extractCopperGeometry({
    copperConductivitySm: syntheticPhysics.materials.copperConductivitySm,
    circuit,
    copperScope: copperExperiment({ circuit }).scope,
  })
  assert.equal(roundWireCoordinate(wires[0].longitudinalMinMm), 0)
})
