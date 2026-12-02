import { test } from "bun:test"
import assert from "node:assert/strict"
import {
  channelCopperScope,
  getSourcePortConnectivityMapFromCircuitJson,
  sourceNetMembers,
} from "../../../../src/board"
import { scopeFor } from "../../../fixtures/copper-scope-board"
import { PlatedPadSpanBoard } from "../../../fixtures/plated-pad-span-board"
import { renderCoreSignals } from "../../../support/core-render"

test("a saved plated-hole pad uses its component rotation for scope proximity and channel bounds", async () => {
  const rendered = await renderCoreSignals(<PlatedPadSpanBoard rotation={90} />)
  // Core writes ccw_rotation on the pad; older exports store rotation only on pcb_component.
  const circuit = rendered.map((record) => {
    if (
      record.type !== "pcb_plated_hole" ||
      record.shape !== "hole_with_polygon_pad"
    )
      return record
    const { ccw_rotation, ...legacyPad } = record
    assert.equal(ccw_rotation, 90)
    return legacyPad
  })
  const pad = circuit.find((record) => record.type === "pcb_plated_hole")
  assert(pad?.shape === "hole_with_polygon_pad" && pad.pcb_port_id)
  const port = circuit.find(
    (record) =>
      record.type === "pcb_port" && record.pcb_port_id === pad.pcb_port_id,
  )
  assert(port?.type === "pcb_port")

  assert(
    scopeFor({ circuit }).extractedSourceIds.includes(port.source_port_id),
    "nearby rotated plated pad should be admitted using pcb_component.rotation",
  )

  const connectivity = getSourcePortConnectivityMapFromCircuitJson(circuit)
  const seeded = channelCopperScope({
    circuit,
    connectivity,
    channelSourceIds: sourceNetMembers({
      connectivity,
      memberId: port.source_port_id,
    }),
    referenceSourceIds: new Set(),
    railSourceIds: new Set(),
    distanceMm: 1,
  })
  const bounds = seeded.channelCopperBounds
  assert(bounds)
  assert(
    bounds.ymax - bounds.ymin > bounds.xmax - bounds.xmin,
    "rotated pad seed bounds should extend along Y rather than X",
  )
})
