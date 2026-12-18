import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"
import { ViaEndBranchBoard } from "../../fixtures/via-end-branch-board"
import { renderCoreSignals } from "../../support/core-render"

test.skipIf(
  Bun.which("ngspice") === null || !vendorAvailable("sn74lvc1g04.ibs"),
)("a port-to-net branch that ends on a trunk via is refused", async () => {
  const solver = new RoutedPipelineSolver({
    input: {
      ...syntheticPhysics,
      circuitJson: await renderCoreSignals(<ViaEndBranchBoard branched />),
      ibisSources: {
        "models/sn74lvc1g04.ibs": await loadVendorModel(vendorModels.cmos),
      },
      nearbyGapMm: 1,
    },
    context: { runSolver: createNativeSolver(), progress: () => undefined },
  })
  await assert.rejects(solver.solveAsync(), {
    code: "channel_fanout",
    message: /a routed trace must join exactly two ports/,
  })
})
