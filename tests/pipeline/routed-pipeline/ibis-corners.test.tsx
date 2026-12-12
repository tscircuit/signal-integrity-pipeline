import { test } from "bun:test"
import assert from "node:assert/strict"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { renderTwoTracePlanInput } from "../../fixtures/two-trace-plan-input"
import { vendorAvailable } from "../../fixtures/vendor-models"

test.skipIf(!Bun.which("ngspice") || !vendorAvailable("sn74lvc1g04.ibs"))(
  "IBIS corners reach bias, edge planning and native waveforms",
  async () => {
    const input = await renderTwoTracePlanInput({
      props: {
        "bit-rate": "100Mbps",
        "duration-seconds": 18e-9,
        "data-pattern": "01",
      },
    })
    const peaks: number[] = []
    const rails: number[] = []
    const edges: number[] = []
    for (const ibisCorner of ["minimum", "typical", "maximum"] as const) {
      const solver = new RoutedPipelineSolver({
        input: { ...input, ibisCorner },
        context: { runSolver: createNativeSolver(), progress: () => undefined },
      })
      await solver.solveAsync()
      const [{ compiled, capture }] = solver.getOutput().channelSimulations
      const [plan] = solver.experimentsAfter(
        "TransientChannelSimulationPlanSolver",
      )
      assert.equal(compiled.evidence.ibis_corner, ibisCorner)
      rails.push(plan.modeling.supplies![0].voltageV)
      edges.push(plan.timing.fastestEdgeSeconds)
      peaks.push(Math.max(...capture.probes[0].voltageLevels))
    }
    assert.deepEqual(rails, [3, 3.3, 3.6])
    assert.ok(edges[0] > edges[1] && edges[1] > edges[2])
    assert.equal(new Set(peaks).size, 3)
  },
  60000,
)
