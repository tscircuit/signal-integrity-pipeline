import { test } from "bun:test"
import assert from "node:assert/strict"
import type { IbisCorner } from "@tscircuit/ibis-to-spice"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { DaisyChainFixture } from "../../fixtures/daisy-chain-fixture"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"

/** Assemble the daisy chain's deck without running ngspice. */
async function probeNames({
  ibisCorner,
}: {
  ibisCorner: IbisCorner | undefined
}): Promise<string[]> {
  const circuitJson = await renderSignals({
    expectedErrors: ["pcb_port_not_connected_error"],
    tree: <DaisyChainFixture routeFinalLeg />,
  })
  const solver = new RoutedPipelineSolver({
    input: {
      circuitJson,
      ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
      ibisCorner,
    },
    context: {
      progress: () => undefined,
      runSolver: async () => {
        throw new Error("deck assembly needs no native solver")
      },
    },
  })
  solver.solveUntilStage("ChannelTransientAnalysisSolver")
  const [experiment] = solver.experimentsAfter("ChannelNetworkAssemblySolver")
  return experiment.deck!.probes.map((probe) => probe.name)
}

test("an explicit typical IBIS corner plans the same probes as no corner", async () => {
  const absent = await probeNames({ ibisCorner: undefined })
  assert.deepEqual(await probeNames({ ibisCorner: "typical" }), absent)
  const minimum = await probeNames({ ibisCorner: "minimum" })
  assert.ok(minimum.length > absent.length)
})
