import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { DaisyChainFixture } from "../../fixtures/daisy-chain-fixture"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"

test("a declared IBIS corner reaches the plan and its manifest", async () => {
  const circuitJson = await renderSignals({
    expectedErrors: ["pcb_port_not_connected_error"],
    tree: <DaisyChainFixture routeFinalLeg ibisCorner="maximum" />,
  })
  const solver = new TransientChannelSimulationPlanSolver({
    ...syntheticPhysics,
    circuitJson,
    ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
  })
  solver.solve()
  const { experiments } = solver.getOutput()
  assert.ok(experiments)
  const [experiment] = experiments
  assert.equal(experiment.modeling.ibisCorner, "maximum")
  const [manifest] = solver.getArtifacts()
  assert.equal(
    JSON.parse(manifest.body).channelSimulations[0].ibisCorner,
    "maximum",
  )
})
