import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { extractCopperGeometry } from "../../../src/board"
import {
  CopperTrace,
  copperExperiment,
  renderCopperGeometryBoard,
} from "../../fixtures/copper-geometry-board"

test("keeps nearby rail copper without emitting rail-only sections", async () => {
  const circuit = await renderCopperGeometryBoard({
    children: (
      <>
        <CopperTrace name="Signal" startX={-1} endX={1} />
        <CopperTrace name="Rail" startY={0.7} net="net.OTHER" />
      </>
    ),
  })
  const { scope: copperScope } = copperExperiment({
    circuit,
    railNetName: "OTHER",
  })
  assert.equal(copperScope.nearbyRailPcbTraceIds.length, 1)
  const { wires, sections } = extractCopperGeometry({
    copperConductivitySm: syntheticPhysics.materials.copperConductivitySm,
    circuit,
    copperScope,
  })
  assert.equal(wires.length, 2)
  assert.deepEqual(
    sections.map(({ startMm, endMm, wires }) => [startMm, endMm, wires.length]),
    [[-1, 1, 2]],
  )
})
