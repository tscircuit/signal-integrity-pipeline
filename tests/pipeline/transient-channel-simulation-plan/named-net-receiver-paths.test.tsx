import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { cloneCircuitJson } from "../../../src/board"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { circuitNodes } from "../../../src/simulation"
import { DaisyChainFixture } from "../../fixtures/daisy-chain-fixture"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"

test("derives unique trace contacts from named receiver paths", async () => {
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
  assert.equal(plan.receiverPaths.length, 2)
  assert.equal(plan.receiverPaths[1].sourceTraceIds?.length, 2)
  const { node } = circuitNodes({
    circuit: cloneCircuitJson(plan.circuitJson),
    modeling: plan.modeling,
    receiverPaths: plan.receiverPaths,
  })
  assert.equal(new Set(plan.requiredSourcePortIds.map(node)).size, 3)
})
