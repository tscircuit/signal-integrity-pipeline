import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { cloneCircuitJson } from "../../../src/board"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { circuitNodes } from "../../../src/simulation"
import { differentialIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"
import Differential from "../../fixtures/unit-differential"

test("rejects a short from an interior series contact to the opposite leg", async () => {
  const circuitJson = await renderSignals({
    tree: <Differential seriesPositive short="series" />,
    expectedErrors: ["pcb_trace_missing_error", "pcb_port_not_connected_error"],
  })
  const solver = new TransientChannelSimulationPlanSolver({
    ...syntheticPhysics,
    circuitJson,
    ibisSources: { "models/sn65hvd72.ibs": differentialIbis },
  })
  solver.solve()
  const [plan] = solver.getOutput().experiments!
  assert.equal(plan.traceContacts.length, 6)
  assert.equal(plan.receiverPaths[0].sourceTraceIds?.length, 5)
  assert.throws(
    () =>
      circuitNodes({
        ...plan,
        circuit: cloneCircuitJson(plan.circuitJson),
      }),
    { domain: "simulation", code: "channel_short" },
  )
})
