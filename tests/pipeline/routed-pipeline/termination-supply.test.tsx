import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { renderSignals } from "../../fixtures/signal-render"
import { TerminatedLineBoard } from "../../fixtures/terminated-line-board"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"

test.skipIf(!Bun.which("ngspice") || !vendorAvailable("sn74lvc1g04.ibs"))(
  "a termination supply reached only through its resistor drives the resistor's far end",
  async () => {
    const circuitJson = await renderSignals({
      tree: <TerminatedLineBoard terminated />,
      expectedErrors: ["pcb_port_not_connected_error"],
    })
    const solver = new RoutedPipelineSolver({
      input: {
        ...syntheticPhysics,
        circuitJson,
        ibisSources: {
          "models/sn74lvc1g04.ibs": await loadVendorModel(vendorModels.cmos),
        },
      },
      context: { runSolver: createNativeSolver(), progress: () => undefined },
    })
    // Today the source is dropped, so the resistor's far end has no node.
    await assert.rejects(solver.solveAsync(), {
      code: "channel_model",
      message: /RT has no selected deck model/,
    })
  },
  60000,
)
