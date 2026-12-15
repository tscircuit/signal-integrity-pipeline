import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { cloneCircuitJson } from "../../../src/board"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { circuitNodes } from "../../../src/simulation"
import { ChannelFixture } from "../../fixtures/channel-fixture"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"
import { inverterModelPath } from "../../fixtures/two-trace-plan-input"

test("allowed unrouted channels retain ideal source connectivity", async () => {
  const circuitJson = await renderSignals({
    tree: <ChannelFixture route="unrouted" />,
    expectedErrors: ["pcb_trace_missing_error", "pcb_port_not_connected_error"],
  })
  const solver = new TransientChannelSimulationPlanSolver({
    ...syntheticPhysics,
    circuitJson,
    ibisSources: { [inverterModelPath]: routedVisualIbis },
  })
  solver.solve()
  const [plan] = solver.getOutput().experiments!
  assert.deepEqual(plan.receiverPaths, [])
  assert.deepEqual(plan.requiredSourcePortIds, [])
  const [signal] =
    cju(circuitJson).simulation_pcb_driver_receiver_channel.list()
  assert.ok(
    signal &&
      "source_port_id" in signal.driver &&
      "source_port_id" in signal.receivers[0],
  )
  const { node } = circuitNodes({
    ...plan,
    circuit: cloneCircuitJson(plan.circuitJson),
  })
  assert.equal(
    node(signal.driver.source_port_id),
    node(signal.receivers[0].source_port_id),
  )
})
