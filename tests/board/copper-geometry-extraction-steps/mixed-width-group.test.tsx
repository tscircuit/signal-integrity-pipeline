import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { extractCopperGeometry } from "../../../src/board"
import {
  CopperTrace,
  copperExperiment,
  renderCopperGeometryBoard,
} from "../../fixtures/copper-geometry-board"

test("groups wires by the furthest edge of the preceding group", async () => {
  const circuit = await renderCopperGeometryBoard({
    children: (
      <>
        <CopperTrace name="Wide" width={4} />
        <CopperTrace name="Middle" startY={0.5} net="net.OTHER" />
        <CopperTrace name="High" startY={2.2} net="net.OTHER" />
      </>
    ),
  })
  const { sections } = extractCopperGeometry({
    copperConductivitySm: syntheticPhysics.materials.copperConductivitySm,
    circuit,
    copperScope: copperExperiment({ circuit }).scope,
  })
  assert.deepEqual(
    sections.map(({ wires }) => wires.length),
    [3],
  )
})
