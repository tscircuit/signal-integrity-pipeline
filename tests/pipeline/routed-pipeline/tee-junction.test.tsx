import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { TeeJunctionBoard } from "../../fixtures/tee-junction-board"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"
import { renderCoreSignals } from "../../support/core-render"

test.skipIf(
  Bun.which("ngspice") === null || !vendorAvailable("sn74lvc1g04.ibs"),
)("a routed tee at a receiver pad is refused as a branch", async () => {
  const solver = new RoutedPipelineSolver({
    input: {
      ...syntheticPhysics,
      circuitJson: await renderCoreSignals(<TeeJunctionBoard branched />),
      ibisSources: {
        "models/sn74lvc1g04.ibs": await loadVendorModel(vendorModels.cmos),
      },
      nearbyGapMm: 1,
    },
    context: { runSolver: createNativeSolver(), progress: () => undefined },
  })
  await assert.rejects(solver.solveAsync(), {
    code: "channel_fanout",
    message: /branched routes are not supported yet/,
  })
})
