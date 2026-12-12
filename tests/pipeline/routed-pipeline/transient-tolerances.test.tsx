import { test } from "bun:test"
import assert from "node:assert/strict"
import { routedVisualFixture } from "../../fixtures/routed-visual"

test("the two-trace deck uses the tolerances its experiment declares", async () => {
  const { root } = await routedVisualFixture()
  const [plan] = root.experimentsAfter("TransientChannelSimulationPlanSolver")
  const experiment = plan.circuitJson.find(
    (record) => record.type === "simulation_experiment",
  )
  const [{ compiled }] = root.getOutput().channelSimulations
  assert.deepEqual(experiment?.spice_options, {
    reltol: 1e-4,
    abstol: 1e-9,
    vntol: 1e-6,
  })
  assert.ok(
    compiled.deck.includes(".options klu reltol=1e-4 abstol=1e-9 vntol=1e-6 "),
  )
})
