import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { cloneCircuitJson } from "../../../src/board"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { generalDeclarations } from "../../../src/simulation"
import { ChannelFixture } from "../../fixtures/channel-fixture"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"

test("receiver paths without explicit trace contacts require the selected model for trace contacts", async () => {
  const circuitJson = await renderSignals({
    tree: <ChannelFixture route="receiver-only" namedNets />,
    expectedErrors: ["pcb_trace_missing_error", "pcb_port_not_connected_error"],
  })
  const solver = new TransientChannelSimulationPlanSolver({
    ...syntheticPhysics,
    circuitJson,
    ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
  })
  solver.solve()
  const [plan] = solver.getOutput().experiments!
  const {
    traceContacts,
    circuitJson: plannedCircuitJson,
    receiverPaths,
    controls,
  } = plan
  const circuit = cloneCircuitJson(plannedCircuitJson)
  const modeling = { ...plan.modeling, passiveComponents: [] }
  const error = {
    domain: "simulation",
    code: "channel_model",
    message: /RS has no selected deck model/,
  }
  assert.throws(
    () =>
      generalDeclarations({
        circuit,
        controls,
        modeling,
        receiverPaths,
        traceContacts,
      }),
    error,
  )
  assert.throws(
    () => generalDeclarations({ circuit, controls, modeling, receiverPaths }),
    error,
  )
})
