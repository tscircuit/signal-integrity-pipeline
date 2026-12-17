import { test } from "bun:test"
import assert from "node:assert/strict"
import { TwoTraceBoard } from "../../../examples/routed/two-trace-board"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderCoreSignals } from "../../support/core-render"

test("missing physical inputs identify the exact required field before simulation", async () => {
  const circuitJson = await renderCoreSignals(<TwoTraceBoard />)
  for (const id of ["ibisCorner", "supplyImpedance"]) {
    const settings = structuredClone(syntheticPhysics)
    Reflect.deleteProperty(settings, id)
    let code = "simulation_scope"
    if (id === "supplyImpedance") code = "supply_reference"
    const solver = new TransientChannelSimulationPlanSolver({
      ...settings,
      circuitJson,
      ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
    })
    assert.throws(() => solver.step(), {
      code,
      subjects: [{ kind: "option", id }],
    })
  }
})
