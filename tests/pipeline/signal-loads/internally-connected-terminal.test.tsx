import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { ChannelNetlistSolver } from "../../../src/simulation"
import { ChannelFixture } from "../../fixtures/channel-fixture"
import { fixturePortId } from "../../fixtures/channel-netlist"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { plannedBindings, renderSignals } from "../../fixtures/signal-render"

test("retains a passive load whose return terminal ties to ground through internal chip pins", async () => {
  const circuitJson = await renderSignals({
    tree: (
      <ChannelFixture route="unrouted">
        <chip
          name="J1"
          pcbX={1}
          pcbY={-1.5}
          pinLabels={{ pin1: "GND_A", pin2: "GND_B" }}
          internallyConnectedPins={[["pin1", "pin2"]]}
          connections={{ GND_A: "net.GND" }}
          footprint={
            <footprint>
              <smtpad
                portHints={["pin1"]}
                pcbX={-0.3}
                pcbY={0}
                width={0.25}
                height={0.25}
                shape="rect"
              />
              <smtpad
                portHints={["pin2"]}
                pcbX={0.3}
                pcbY={0}
                width={0.25}
                height={0.25}
                shape="rect"
              />
            </footprint>
          }
        />
        <resistor
          name="RLOAD"
          resistance="100"
          footprint="0402"
          pcbX={-1}
          pcbY={-1.5}
          connections={{ pin2: ".J1 > .GND_B" }}
        />
        <trace
          from=".TX > .Y"
          to=".RLOAD > .pin1"
          pcbPath={[".TX > .Y", ".RLOAD > .pin1"]}
        />
      </ChannelFixture>
    ),
    expectedErrors: ["pcb_trace_missing_error", "pcb_port_not_connected_error"],
  })
  const bindings = plannedBindings({
    circuitJson,
    ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
  })
  const db = cju([...circuitJson])
  const load = db.source_component.getWhere({ name: "RLOAD" })
  assert.ok(load)
  assert.deepEqual(bindings.modeling.passiveComponents, [
    { sourceComponentId: load.source_component_id },
  ])

  const solver = new ChannelNetlistSolver(bindings)
  solver.solve()

  const { nodeMap, electricalLines } = solver.getOutput().value
  const signalPortId = fixturePortId({ db, component: "RLOAD", pin: 1 })
  const returnPortId = fixturePortId({ db, component: "RLOAD", pin: 2 })
  assert.equal(nodeMap[returnPortId], "0")
  assert.ok(
    electricalLines.includes(`RPHYSICAL0 ${nodeMap[signalPortId]} 0 100`),
  )
})
