import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { DecoupledLineBoard } from "../../fixtures/decoupled-line-board"
import { renderSignals } from "../../fixtures/signal-render"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"

/** Each signal via's plane opening has a 0.35 mm radius, which the line crosses to reach the barrel. */
const REFERENCE_EDGE_LIMIT_MM = 0.5

test.skipIf(!Bun.which("ngspice") || !vendorAvailable("sn74lvc1g04.ibs"))(
  "a line that changes from the VCC plane to ground beside a decoupling capacitor",
  async () => {
    const circuitJson = await renderSignals({
      tree: <DecoupledLineBoard />,
      expectedErrors: ["pcb_port_not_connected_error"],
    })
    const solver = new RoutedPipelineSolver({
      input: {
        ...syntheticPhysics,
        circuitJson,
        referenceEdgeLimitMm: REFERENCE_EDGE_LIMIT_MM,
        ibisSources: {
          "models/sn74lvc1g04.ibs": await loadVendorModel(vendorModels.cmos),
        },
      },
      context: { runSolver: createNativeSolver(), progress: () => undefined },
    })
    // Today the return on the VCC plane has no modeled path to ground at the
    // driver's signal via, even with C1 beside it.
    await assert.rejects(solver.solveAsync(), {
      code: "supply_reference",
      message: /pcb_via_8: unresolved reference transfer/,
    })
  },
  60000,
)
