import { test } from "bun:test"
import assert from "node:assert/strict"
import { TwoTraceBoard } from "../../../examples/routed/two-trace-board"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { inverterModelPath } from "../../fixtures/two-trace-plan-input"
import { renderCoreSignals } from "../../support/core-render"

test("planning returns one lowered board and a separate frozen manifest", async () => {
  const circuitJson = await renderCoreSignals(<TwoTraceBoard />)
  const solver = new TransientChannelSimulationPlanSolver({
    ...syntheticPhysics,
    circuitJson,
    ibisSources: { [inverterModelPath]: routedVisualIbis },
  })
  solver.solve()
  const output = solver.getOutput()
  const { experiments: value } = output
  const artifacts = solver.getArtifacts()
  assert.ok(value)
  const [plan] = value
  assert.notEqual(plan.circuitJson, output.circuitJson)
  assert.ok(Object.isFrozen(value))
  assert.ok(Object.isFrozen(output))
  assert.ok(Object.isFrozen(artifacts))
  assert.ok(Object.isFrozen(artifacts[0]))
})
