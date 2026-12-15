import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { cloneCircuitJson } from "../../../src/board"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { circuitNodes } from "../../../src/simulation"
import { ChannelFixture } from "../../fixtures/channel-fixture"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"

test("a collapsed receiver reports cycle evidence without fabricating a receiver path", async () => {
  const circuitJson = await renderSignals({
    tree: <ChannelFixture route="parallel-passives" short="channel" />,
    expectedErrors: ["pcb_trace_missing_error", "pcb_port_not_connected_error"],
  })
  const solver = new TransientChannelSimulationPlanSolver({
    ...syntheticPhysics,
    circuitJson,
    ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
  })
  solver.solve()
  const [plan] = solver.getOutput().experiments!
  const [contacts] = plan.traceContacts
  assert.equal(plan.receiverPaths.length, 0)
  assert.throws(
    () =>
      circuitNodes({
        ...plan,
        circuit: cloneCircuitJson(plan.circuitJson),
      }),
    {
      code: "channel_short",
      message: new RegExp(
        `${contacts.sourceTraceId}.*${contacts.fromSourcePortId}.*${contacts.toSourcePortId}`,
      ),
    },
  )
})
