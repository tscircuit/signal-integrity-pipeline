import { test } from "bun:test"
import assert from "node:assert/strict"
import { TwoTraceBoard } from "../../../examples/routed/two-trace-board"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { cloneCircuitJson } from "../../../src/board"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { circuitNodes } from "../../../src/simulation"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderCoreSignals } from "../../support/core-render"

test("keeps both receiver paths and their SPICE nodes on the two-trace example", async () => {
  const circuitJson = await renderCoreSignals(<TwoTraceBoard />)
  const solver = new TransientChannelSimulationPlanSolver({
    ...syntheticPhysics,
    circuitJson,
    ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
    nearbyGapMm: 1,
  })
  solver.solve()
  const [plan] = solver.getOutput().experiments!
  assert.deepEqual(plan.scope.channelPcbTraceIds, [
    "pcb_trace_0",
    "pcb_trace_1",
  ])
  const nodes = circuitNodes({
    ...plan,
    circuit: cloneCircuitJson(plan.circuitJson),
  })
  assert.deepEqual(
    plan.receiverPaths.map(
      ({
        channelName: port,
        sourceTraceId,
        fromSourcePortId: from,
        toSourcePortId: to,
      }) => ({
        port,
        sourceTraceId,
        driverNode: nodes.node(from),
        receiverNode: nodes.node(to),
      }),
    ),
    [
      {
        port: "DATA",
        sourceTraceId: "source_trace_6",
        driverNode: "n2",
        receiverNode: "n8",
      },
      {
        port: "VICTIM",
        sourceTraceId: "source_trace_13",
        driverNode: "n15",
        receiverNode: "n20",
      },
    ],
  )
})
