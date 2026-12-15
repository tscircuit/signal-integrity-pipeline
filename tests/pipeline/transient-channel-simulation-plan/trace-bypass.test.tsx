import { expect, test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { cloneCircuitJson } from "../../../src/board"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { circuitNodes } from "../../../src/simulation"
import { DaisyChainFixture } from "../../fixtures/daisy-chain-fixture"
import "../../fixtures/extend-expect-circuit-snapshot"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"

test("rejects an ideal bypass past the declared receiver", async () => {
  const circuitJson = await renderSignals({
    tree: <DaisyChainFixture routeFinalLeg bypassFinalLeg />,
    expectedErrors: ["pcb_trace_missing_error", "pcb_port_not_connected_error"],
  })
  const solver = new TransientChannelSimulationPlanSolver({
    ...syntheticPhysics,
    circuitJson,
    ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
  })
  solver.solve()
  const [plan] = solver.getOutput().experiments!
  assert.equal(plan.traceContacts.length, 2)
  expect(circuitJson).toMatchPcbSnapshot(import.meta.path)
  assert.throws(
    () =>
      circuitNodes({
        ...plan,
        circuit: cloneCircuitJson(plan.circuitJson),
      }),
    { domain: "simulation", code: "channel_short" },
  )
})
