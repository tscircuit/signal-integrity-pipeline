import { expect, test } from "bun:test"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { DaisyChainFixture } from "../../fixtures/daisy-chain-fixture"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"

test("the corner sweep rejects a channel simulation that declares its corner", async () => {
  const circuitJson = await renderSignals({
    expectedErrors: ["pcb_port_not_connected_error"],
    tree: <DaisyChainFixture routeFinalLeg ibisCorner="minimum" />,
  })
  const sweep = RoutedPipelineSolver.sweepIbisCorners({
    input: {
      ...syntheticPhysics,
      circuitJson,
      ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
    },
    context: {
      progress: () => undefined,
      runSolver: async () => {
        throw new Error("Unexpected transient")
      },
    },
  })
  await expect(sweep).rejects.toMatchObject({ code: "simulation_scope" })
})
