import { test } from "bun:test"
import assert from "node:assert/strict"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { withIbisCorner } from "../../../src/pipeline/with-ibis-corner"
import { renderTwoTracePlanInput } from "../../fixtures/two-trace-plan-input"
import { vendorAvailable } from "../../fixtures/vendor-models"

test.skipIf(!Bun.which("ngspice") || !vendorAvailable("sn74lvc1g04.ibs"))(
  "rejects a maximum corner transient with reversed internal rails",
  async () => {
    const input = await renderTwoTracePlanInput({
      props: {
        "bit-rate": "100Mbps",
        "duration-seconds": 18e-9,
        "data-pattern": "01",
      },
    })
    const solver = new RoutedPipelineSolver({
      input: {
        ...input,
        circuitJson: withIbisCorner({
          circuitJson: input.circuitJson,
          ibisCorner: "maximum",
        }),
        accuracy: "refined",
        supplyImpedance: {
          resistanceOhms: 0.1,
          inductanceH: 1e-9,
          capacitanceF: 1e-8,
        },
      },
      context: { runSolver: createNativeSolver(), progress: () => undefined },
    })
    await assert.rejects(solver.solveAsync(), /die supply reversed/)
  },
  30000,
)
