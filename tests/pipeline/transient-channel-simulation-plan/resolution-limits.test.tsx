import { test } from "bun:test"
import assert from "node:assert/strict"
import { TwoTraceBoard } from "../../../examples/routed/two-trace-board"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderCoreSignals } from "../../support/core-render"

test("planning rejects incomplete or invalid resolution limits on empty and routed boards", async () => {
  const routedBoard = await renderCoreSignals(<TwoTraceBoard />)
  for (const circuitJson of [[], routedBoard]) {
    const limits = { mode: "checked", voltageV: 0, timeSeconds: 0 } as const
    for (const accuracy of [
      "checked",
      { mode: "checked" },
      { ...limits, voltageV: -1 },
      { ...limits, voltageV: Number.POSITIVE_INFINITY },
      { ...limits, timeSeconds: Number.NaN },
      { ...limits, timeSeconds: -1 },
    ]) {
      const solver = new TransientChannelSimulationPlanSolver({
        ...syntheticPhysics,
        circuitJson,
        ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
        // @ts-expect-error Verify invalid JavaScript inputs before field extraction.
        accuracy,
      })
      assert.throws(() => solver.step(), {
        code: "simulation_scope",
        subjects: [{ kind: "option", id: "accuracy" }],
      })
    }
  }
})
