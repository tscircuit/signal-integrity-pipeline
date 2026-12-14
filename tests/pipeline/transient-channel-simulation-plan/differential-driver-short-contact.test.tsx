import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { cloneCircuitJson } from "../../../src/board"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { circuitNodes } from "../../../src/simulation"
import { differentialIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"
import Differential from "../../fixtures/unit-differential"

test("names the physical driver contacts shorted between P and N", async () => {
  const circuitJson = await renderSignals({
    tree: <Differential routedTermination short="TX" />,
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
  assert.ok(positive)
  assert.ok(negative)
  assert.throws(
    () =>
      circuitNodes({
        ...plan,
        circuit: cloneCircuitJson(plan.circuitJson),
      }),
    {
      domain: "simulation",
      code: "channel_short",
      message: `channel_short: BUS: negative contact ${negative.fromSourcePortId} is shorted to ${positive.fromSourcePortId}`,
    },
  )
})
