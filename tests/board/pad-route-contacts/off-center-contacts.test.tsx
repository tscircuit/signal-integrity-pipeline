import { test } from "bun:test"
import assert from "node:assert/strict"
import {
  CopperGeometryExtractionSolver,
  padRouteContacts,
} from "../../../src/board"
import {
  CopperPad,
  CopperTrace,
  copperExperiment,
  renderCopperGeometryBoard,
} from "../../fixtures/copper-geometry-board"

test("records off-center same-layer wire endpoints and via landings while excluding gaps", async () => {
  const circuit = await renderCopperGeometryBoard({
    reference: <copperpour connectsTo="net.GND" layer="inner1" unbroken />,
    children: (
      <>
        <CopperTrace name="Signal" startX={0} endX={4} width={0.5} />
        <CopperPad name="Offset" x={0} y={0.35} />
        <CopperPad name="Bottom" x={4} y={0.15} layer="bottom" />
        <CopperPad name="Detached" x={0} y={2} />
        <via
          connectsTo="net.SIGNAL"
          pcbX={4}
          pcbY={0}
          fromLayer="top"
          toLayer="bottom"
          outerDiameter={0.6}
          holeDiameter={0.25}
        />
      </>
    ),
  })
  const input = copperExperiment({
    circuit,
    required: ["Offset", "Bottom"],
  })
  const solver = new CopperGeometryExtractionSolver({
    ...input,
    referenceEdgeLimitMm: 2,
  })
  solver.solve()
  const experiment = solver.getOutput()
  const contacts = padRouteContacts({
    circuit,
    geometry: experiment.copper!,
    scope: experiment.scope!,
  })
  assert.ok(
    contacts.some(
      (contact) =>
        contact.layer === "top" &&
        contact.point[0] === 0 &&
        contact.point[1] === 0,
    ),
    "off-center top pad records the touching top wire endpoint",
  )
  assert.ok(
    contacts.some(
      (contact) =>
        contact.layer === "bottom" &&
        contact.point[0] === 4 &&
        contact.point[1] === 0,
    ),
    "off-center bottom pad records the touching via landing on bottom",
  )
  assert.equal(
    contacts.some((contact) => contact.point[1] === 2),
    false,
    "detached pad with a real gap stays excluded",
  )
})
