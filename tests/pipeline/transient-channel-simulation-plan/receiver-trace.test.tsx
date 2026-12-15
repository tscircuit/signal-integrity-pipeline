import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { ChannelFixture } from "../../fixtures/channel-fixture"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"
import { inverterModelPath } from "../../fixtures/two-trace-plan-input"

test("a routed receiver segment survives an ideal driver segment", async () => {
  const circuitJson = await renderSignals({
    tree: <ChannelFixture route="receiver-only" />,
    expectedErrors: ["pcb_trace_missing_error", "pcb_port_not_connected_error"],
  })
  const solver = new TransientChannelSimulationPlanSolver({
    ...syntheticPhysics,
    circuitJson,
    ibisSources: { [inverterModelPath]: routedVisualIbis },
  })
  solver.solve()
  const [plan] = solver.getOutput().experiments!
  const [pcbTraceId] = plan.scope.channelPcbTraceIds
  const trace = cju(circuitJson).pcb_trace.get(pcbTraceId)
  assert.ok(trace?.type === "pcb_trace" && trace.source_trace_id)
  assert.equal(plan.scope.channelPcbTraceIds.length, 1)
  assert.deepEqual(
    plan.receiverPaths.map((receiverPath) => receiverPath.sourceTraceId),
    [trace.source_trace_id],
  )
})
