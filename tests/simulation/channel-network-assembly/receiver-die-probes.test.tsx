import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import type { Probe } from "../../../src/model"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { DaisyChainFixture } from "../../fixtures/daisy-chain-fixture"
import {
  quietDriverIbis,
  routedVisualIbis,
} from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"

/** Assemble the daisy chain's deck without running ngspice. */
async function assembledProbes({
  probeAtReceiverDie,
  ibis,
}: {
  probeAtReceiverDie: boolean
  ibis: string
}): Promise<readonly Probe[]> {
  const circuitJson = await renderSignals({
    expectedErrors: ["pcb_port_not_connected_error"],
    tree: (
      <DaisyChainFixture
        routeFinalLeg
        probeAtReceiverDie={probeAtReceiverDie}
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

test("probeAtReceiverDie records the receiver at its die under the pin probe's name", async () => {
  const pin = await assembledProbes({
    probeAtReceiverDie: false,
    ibis: quietDriverIbis,
  })
  const die = await assembledProbes({
    probeAtReceiverDie: true,
    ibis: quietDriverIbis,
  })
  assert.equal(pin[0].name, "DATA_0")
  assert.deepEqual(
    die.map((probe) => probe.name),
    pin.map((probe) => probe.name),
  )
  assert.equal(die[0].simulationVoltageProbeId, pin[0].simulationVoltageProbeId)
  assert.notEqual(die[0].signalNode, pin[0].signalNode)
  assert.notEqual(die[0].referenceNode, pin[0].referenceNode)
  const unpackaged = await assembledProbes({
    probeAtReceiverDie: true,
    ibis: routedVisualIbis,
  })
  const unpackagedPin = await assembledProbes({
    probeAtReceiverDie: false,
    ibis: routedVisualIbis,
  })
  assert.equal(
    unpackaged[0].signalNode,
    unpackagedPin[0].signalNode,
    "without package values the die and the pin are the same node",
  )
})
