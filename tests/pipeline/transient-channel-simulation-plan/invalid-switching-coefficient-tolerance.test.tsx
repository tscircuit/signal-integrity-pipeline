import { test } from "bun:test"
import assert from "node:assert/strict"
import { TwoTraceBoard } from "../../../examples/routed/two-trace-board"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderCoreSignals } from "../../support/core-render"

test("planning rejects invalid IBIS switching coefficient tolerances on empty and routed boards", async () => {
  const routedBoard = await renderCoreSignals(<TwoTraceBoard />)
  for (const circuitJson of [[], routedBoard]) {
    for (const tolerance of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const solver = new TransientChannelSimulationPlanSolver({
        ...syntheticPhysics,
        circuitJson,
        ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
        ibisSwitchingCoefficientTolerance: tolerance,
      })
      assert.throws(() => solver.step(), {
        code: "simulation_scope",
        subjects: [{ kind: "option", id: "ibisSwitchingCoefficientTolerance" }],
      })
    }
  }
})
