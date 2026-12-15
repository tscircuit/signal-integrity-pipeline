import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { Wire } from "../../fixtures/copper-scope-board"
import { DaisyChainFixture } from "../../fixtures/daisy-chain-fixture"
import { assertPlanDrawingSnapshot } from "../../fixtures/plan-drawing-snapshot"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"

test("a declared nearby copper inclusion distance scopes the plan", async () => {
  const circuitJson = await renderSignals({
    expectedErrors: ["pcb_port_not_connected_error"],
    tree: (
      <DaisyChainFixture
        routeFinalLeg
        boardWidthMm={40}
        nearbyCopperInclusionDistance="1mm"
      >
        <Wire name="NEIGHBOR" y={3} />
      </DaisyChainFixture>
    ),
  })
  const db = cju([...circuitJson])
  const simulation = db.simulation_pcb_transient_channel_simulation.list()[0]
  const neighborTrace = db.source_trace.getWhere({ name: "NEIGHBOR_route" })
  const pcbTrace = db.pcb_trace.getWhere({
    source_trace_id: neighborTrace?.source_trace_id,
  })
  assert.ok(pcbTrace)
  const solver = new TransientChannelSimulationPlanSolver({
    ...syntheticPhysics,
    circuitJson,
    ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
  })
  solver.solve()
  assertPlanDrawingSnapshot({
    drawing: solver.visualize(),
    module: "pipeline/transient-channel-simulation-plan",
    name: "declared-nearby-copper-distance",
    caption:
      "The simulation declares a 1 mm nearby copper inclusion distance. The search envelope should stop 1 mm from the channel and leave the trace 3 mm away out of scope.",
  })
  assert.equal(simulation.nearby_copper_inclusion_distance, 1)
  const { scope: copperScope } = solver.getOutput().experiments![0]
  assert.equal(copperScope.nearbyGapMm, 1)
  assert.ok(!copperScope.extractedPcbTraceIds.includes(pcbTrace.pcb_trace_id))
})
