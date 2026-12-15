import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { cloneCircuitJson } from "../../../src/board"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { circuitNodes } from "../../../src/simulation"
import { differentialIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"
import Differential from "../../fixtures/unit-differential"

test("keeps four physical traces and maps only the two declared differential receivers", async () => {
  const circuitJson = await renderSignals({
    tree: <Differential routedTermination />,
    expectedErrors: ["pcb_port_not_connected_error"],
  })
  const solver = new TransientChannelSimulationPlanSolver({
    ...syntheticPhysics,
    circuitJson,
    ibisSources: { "models/sn65hvd72.ibs": differentialIbis },
  })
  solver.solve()
  const [plan] = solver.getOutput().experiments!
  assert.deepEqual(
    plan.traceContacts.map((contacts) => contacts.sourceTraceId),
    ["source_trace_6", "source_trace_9", "source_trace_8", "source_trace_7"],
  )
  const nodes = circuitNodes({
    ...plan,
    circuit: cloneCircuitJson(plan.circuitJson),
  })
  assert.deepEqual(
    plan.receiverPaths.map(
      ({ sourceTraceId, fromSourcePortId: from, toSourcePortId: to }) => [
        sourceTraceId,
        nodes.node(from),
        nodes.node(to),
      ],
    ),
    [
      ["source_trace_6", "n1", "n8"],
      ["source_trace_7", "n2", "n9"],
    ],
  )
})
