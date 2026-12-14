import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { Wire } from "../../fixtures/copper-scope-board"
import { DaisyChainFixture } from "../../fixtures/daisy-chain-fixture"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"

test("only an explicit distance excludes the same-layer trace on a wide board", async () => {
  const circuitJson = await renderSignals({
    expectedErrors: ["pcb_port_not_connected_error"],
    tree: (
      <DaisyChainFixture routeFinalLeg boardWidthMm={120}>
        <Wire name="DISTANT" x={50} y={1} extent={3} />
      </DaisyChainFixture>
    ),
  })
  const db = cju([...circuitJson])
  const trace = db.source_trace.getWhere({ name: "DISTANT_route" })
  assert.ok(trace)
  const copper = db.pcb_trace.getWhere({
    source_trace_id: trace.source_trace_id,
  })
  assert.ok(copper)
  const board = db.pcb_board.list()[0]
  assert.ok(board.width && board.height)
  const diagonal = Math.hypot(board.width, board.height)
  const included = [undefined, 32, diagonal].map((nearbyGapMm) => {
    const solver = new TransientChannelSimulationPlanSolver({
      ...syntheticPhysics,
      circuitJson,
      nearbyGapMm,
      ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
    })
    solver.solve()
    const { scope } = solver.getOutput().experiments![0]
    return scope.extractedPcbTraceIds.includes(copper.pcb_trace_id)
  })
  assert.deepEqual(included, [true, false, true])
})
