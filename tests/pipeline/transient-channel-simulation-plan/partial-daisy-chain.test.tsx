import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { cloneCircuitJson, endpointPorts } from "../../../src/board"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { circuitNodes } from "../../../src/simulation"
import { DaisyChainFixture } from "../../fixtures/daisy-chain-fixture"
import { expectPlanPcbSnapshot } from "../../fixtures/plan-pcb-snapshot"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"

test("a partially routed daisy chain keeps its ideal receiver connection", async () => {
  const circuitJson = await renderSignals({
    tree: <DaisyChainFixture routeFinalLeg={false} />,
    expectedErrors: ["pcb_trace_missing_error", "pcb_port_not_connected_error"],
  })
  const solver = new TransientChannelSimulationPlanSolver({
    ...syntheticPhysics,
    circuitJson,
    ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
  })
  solver.solve()
  const [plan] = solver.getOutput().experiments!
  assert.equal(plan.scope.channelPcbTraceIds.length, 1)
  const [driverReceiverChannel] =
    cju(circuitJson).simulation_pcb_driver_receiver_channel.list()
  const [driverSourcePortId] = endpointPorts(driverReceiverChannel.driver)
  const [middleSourcePortId, finalSourcePortId] =
    driverReceiverChannel.receivers.flatMap(endpointPorts)
  const { node } = circuitNodes({
    ...plan,
    circuit: cloneCircuitJson(plan.circuitJson),
  })
  assert.notEqual(node(driverSourcePortId), node(middleSourcePortId))
  assert.equal(node(middleSourcePortId), node(finalSourcePortId))
  expectPlanPcbSnapshot({
    circuitJson,
    plan,
    expectedTraceCount: 1,
    testPath: import.meta.path,
    caption: `MID.A and RX.A share ${node(middleSourcePortId)} on the ideal leg`,
  })
})
