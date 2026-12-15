import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { cloneCircuitJson } from "../../../src/board"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { circuitNodes } from "../../../src/simulation"
import { DaisyChainFixture } from "../../fixtures/daisy-chain-fixture"
import { expectPlanPcbSnapshot } from "../../fixtures/plan-pcb-snapshot"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"

test("a redundant named net preserves the ideal junction between two traces", async () => {
  const circuitJson = await renderSignals({
    tree: <DaisyChainFixture routeFinalLeg idealMiddleLeg namedNet />,
    expectedErrors: ["pcb_trace_missing_error", "pcb_port_not_connected_error"],
  })
  const solver = new TransientChannelSimulationPlanSolver({
    ...syntheticPhysics,
    circuitJson,
    ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
  })
  solver.solve()
  const [plan] = solver.getOutput().experiments!
  const { node } = circuitNodes({
    ...plan,
    circuit: cloneCircuitJson(plan.circuitJson),
  })
  const [driverTraceContacts, receiverTraceContacts] = plan.traceContacts
  const middleNode = node(driverTraceContacts.toSourcePortId)
  assert.ok(
    [
      node(receiverTraceContacts.fromSourcePortId),
      node(receiverTraceContacts.toSourcePortId),
    ].includes(middleNode),
  )
  assert.equal(new Set(plan.requiredSourcePortIds.map(node)).size, 3)
  assert.equal(plan.receiverPaths[1]?.sourceTraceIds?.length, 2)
  expectPlanPcbSnapshot({
    circuitJson,
    plan,
    expectedTraceCount: 2,
    testPath: import.meta.path,
    caption: `DATA names both traces; MID.A and JOIN.A share ${middleNode}`,
  })
})
