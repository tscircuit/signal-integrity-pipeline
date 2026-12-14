import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { cloneCircuitJson } from "../../../src/board"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { circuitNodes } from "../../../src/simulation"
import { ChannelFixture } from "../../fixtures/channel-fixture"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"

test("ground shunts do not create a bypass across a single-ended load trace", async () => {
  const circuitJson = await renderSignals({
    tree: (
      <ChannelFixture route="unrouted">
        <resistor
          name="RSHUNT"
          resistance="10k"
          footprint="0402"
          pcbX={-3}
          pcbY={3}
          connections={{ pin1: ".TX > .Y", pin2: "net.GND" }}
        />
        <resistor
          name="RLOAD"
          resistance="10k"
          footprint="0402"
          pcbX={-1}
          pcbY={2}
          connections={{ pin2: "net.GND" }}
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
  const solver = new TransientChannelSimulationPlanSolver({
    ...syntheticPhysics,
    circuitJson,
    ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
  })
  solver.solve()
  const [plan] = solver.getOutput().experiments!
  assert.equal(plan.traceContacts.length, 1)
  assert.deepEqual(plan.receiverPaths, [])
  const [{ fromSourcePortId, toSourcePortId }] = plan.traceContacts
  const { node } = circuitNodes({
    ...plan,
    circuit: cloneCircuitJson(plan.circuitJson),
  })
  assert.notEqual(node(fromSourcePortId), node(toSourcePortId))
})
