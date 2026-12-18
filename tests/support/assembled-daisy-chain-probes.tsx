import { syntheticPhysics } from "../../examples/synthetic-physics"
import type { Probe } from "../../src/model"
import { RoutedPipelineSolver } from "../../src/pipeline"
import { DaisyChainFixture } from "../fixtures/daisy-chain-fixture"
import { renderSignals } from "../fixtures/signal-render"

/**
 * Assemble the routed daisy chain's deck without running ngspice and return
 * its probes.
 * @param probeAtReceiverDie - Record receivers at their die.
 * @param ibis - The IBIS text for `models/sn74lvc1g04.ibs`.
 * @param pattern - The channel's pattern; `"0"` makes the signal quiet.
 */
export async function assembledDaisyChainProbes({
  probeAtReceiverDie,
  ibis,
  pattern,
}: {
  probeAtReceiverDie: boolean
  ibis: string
  pattern?: string
}): Promise<readonly Probe[]> {
  const circuitJson = await renderSignals({
    expectedErrors: ["pcb_port_not_connected_error"],
    tree: (
      <DaisyChainFixture
        routeFinalLeg
        probeAtReceiverDie={probeAtReceiverDie}
        pattern={pattern}
      />
    ),
  })
  const solver = new RoutedPipelineSolver({
    input: {
      ...syntheticPhysics,
      circuitJson,
      ibisSources: { "models/sn74lvc1g04.ibs": ibis },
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
  return experiment.deck!.probes
}
