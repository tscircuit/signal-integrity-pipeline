import { test } from "bun:test"
import assert from "node:assert/strict"
import { routedVisualFixture } from "../../fixtures/routed-visual"

test("the two-trace deck uses looser tolerances than its experiment declares", async () => {
  const { root } = await routedVisualFixture()
  const [plan] = root.experimentsAfter("TransientChannelSimulationPlanSolver")
  const experiment = plan.circuitJson.find(
    (record) => record.type === "simulation_experiment",
  )
  const [{ compiled }] = root.getOutput().channelSimulations
  assert.deepEqual(experiment?.spice_options, {
    reltol: 1e-5,
    abstol: 1e-12,
    vntol: 1e-8,
  })
  assert.ok(
    compiled.deck.includes(".options klu reltol=1e-4 abstol=1e-9 vntol=1e-6 "),
  )
})
