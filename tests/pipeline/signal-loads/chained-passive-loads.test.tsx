import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { ChannelNetlistSolver } from "../../../src/simulation"
import { differentialIbis } from "../../fixtures/routed-visual-fixture"
import { plannedBindings, renderSignals } from "../../fixtures/signal-render"
import Differential from "../../fixtures/unit-differential"

test("retains series passives joined at an unrouted midpoint while omitting open passive chains", async () => {
  const circuitJson = await renderSignals({
    tree: (
      <Differential partialSeriesPair allowUnroutedTraces>
        <resistor
          name="ROPEN1"
          resistance="50"
          footprint="0402"
          pcbX={-7}
          pcbY={0.8}
          connections={{ pin1: ".RX > .A" }}
        />
        <resistor
          name="ROPEN2"
          resistance="50"
          footprint="0402"
          pcbX={-7}
          pcbY={-0.8}
          connections={{ pin1: ".ROPEN1 > .pin2" }}
        />
      </Differential>
    ),
    expectedErrors: ["pcb_trace_missing_error", "pcb_port_not_connected_error"],
  })
  const bindings = plannedBindings({
    circuitJson,
    ibisSources: { "models/sn65hvd72.ibs": differentialIbis },
  })
  const db = cju([...circuitJson])
  const selectedNames = (bindings.modeling.passiveComponents ?? []).map(
    ({ sourceComponentId }) =>
      db.source_component.getWhere({ source_component_id: sourceComponentId })
        ?.name,
  )
  assert.deepEqual(selectedNames.toSorted(), [
    "RA1",
    "RA2",
    "RB1",
    "RB2",
    "RTERM",
  ])

  const solver = new ChannelNetlistSolver(bindings)
  solver.solve()

  const { electricalLines } = solver.getOutput().value
  assert.equal(
    electricalLines.filter((line) => line.startsWith("RPHYSICAL")).length,
    5,
  )
})
