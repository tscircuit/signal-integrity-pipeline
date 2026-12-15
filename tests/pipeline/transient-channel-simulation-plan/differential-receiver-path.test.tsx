import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { differentialIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"
import Differential from "../../fixtures/unit-differential"

test("dual terminations do not send the positive receiver path down the negative leg", async () => {
  const circuitJson = await renderSignals({
    tree: <Differential seriesPositive />,
    expectedErrors: ["pcb_trace_missing_error", "pcb_port_not_connected_error"],
  })
  const solver = new TransientChannelSimulationPlanSolver({
    ...syntheticPhysics,
    circuitJson,
    ibisSources: { "models/sn65hvd72.ibs": differentialIbis },
  })
  solver.solve()
  const [plan] = solver.getOutput().experiments!
  const [positive, negative] = plan.receiverPaths
  assert.ok(positive && negative)
  assert.equal(plan.traceContacts.length, 6)
  assert.equal(positive.sourceTraceIds?.length, 5)
  assert.ok(!positive.sourceTraceIds?.includes(negative.sourceTraceId))
})
