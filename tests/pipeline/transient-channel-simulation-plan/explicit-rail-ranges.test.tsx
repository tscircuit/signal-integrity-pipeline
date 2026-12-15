import { test } from "bun:test"
import assert from "node:assert/strict"
import { TwoTraceBoard } from "../../../examples/routed/two-trace-board"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { inverterModelPath } from "../../fixtures/two-trace-plan-input"
import { renderCoreSignals } from "../../support/core-render"

test("explicit supply references preserve the voltage screen and override the default range", async () => {
  const circuitJson = await renderCoreSignals(<TwoTraceBoard />)
  for (const [reference, highV] of [
    ["", 3.6],
    ["[Pulldown Reference] 0 0 0", 3.6],
    ["[Pullup Reference] 3.3 3.0 3.5\n[Pulldown Reference] 0 0 0", 3.5],
  ] as const) {
    const model = routedVisualIbis.replaceAll(
      "[Voltage Range] 3.3 3.3 3.3",
      `[Voltage Range] 3.3 3.0 3.6\n${reference}`,
    )
    const solver = new TransientChannelSimulationPlanSolver({
      ...syntheticPhysics,
      circuitJson,
      ibisSources: { [inverterModelPath]: model },
      nearbyGapMm: 1,
    })
    solver.step()
    assert.equal(solver.solved, true)
    const ranges = Object.values(
      solver.getOutput().experiments![0].modeling.railRanges ?? {},
    )
    assert.ok(ranges.length > 0, reference)
    for (const range of ranges) assert.deepEqual(range, { lowV: 3, highV })
  }
})
