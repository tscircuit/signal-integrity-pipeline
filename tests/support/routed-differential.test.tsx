import { test } from "bun:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import type { SourceTrace } from "circuit-json"
import { syntheticPhysics } from "../../examples/synthetic-physics"
import { RoutedPipelineSolver } from "../../src/pipeline"
import { dieNodes } from "../../src/simulation/netlist/die-nodes"
import { probesAtReceiverDie } from "../../src/simulation/netlist/probes-at-receiver-die"
import { prepareChannelSimulations } from "../fixtures/signal-render"
import { VendorDifferential } from "../fixtures/vendor-differential"
import { renderCoreSignals } from "./core-render"
import { withProbeAtReceiverDie } from "./with-probe-at-receiver-die"

/** Evidence for the routed length of one bus leg. */
interface RouteEvidence {
  sourceTraceId: SourceTrace["source_trace_id"]
  length_mm: number
}

test.skipIf(!process.env.IBIS_MODEL_DIR)(
  "differential receiver shares its pin with a termination stub",
  async () => {
    const circuit = await renderCoreSignals(<VendorDifferential />)
    const sources = {
      "models/sn65hvd72.ibs": await readFile(
        `${process.env.IBIS_MODEL_DIR}/sn65hvd72.ibs`,
        "utf8",
      ),
    }
    const [channelSimulation] = prepareChannelSimulations({ circuit, sources })
    assert.equal(
      channelSimulation.settings.traceContacts.length,
      4,
      "two bus routes and two termination stubs",
    )
    const port = {
      progress: (): void => undefined,
      runSolver: async (): Promise<never> => {
        throw new Error("compiler test must not run ngspice")
      },
    }
    const solver = new RoutedPipelineSolver({
      input: {
        ...syntheticPhysics,
        circuitJson: circuit,
        ibisSources: sources,
      },
      context: port,
    })
    solver.solveUntilStage("ChannelTransientAnalysisSolver")
    const result = solver.experimentsAfter("ChannelNetworkAssemblySolver")[0]
      .deck!
    assert.equal(
      result.probes.filter(
        (p) => !p.simulationVoltageProbeId.startsWith("die_rail_"),
      ).length,
      3,
      "differential receiver and both physical legs",
    )
    assert.match(
      result.deck,
      /R.*120/m,
      "physical termination remains in the circuit",
    )
    const atDie = new RoutedPipelineSolver({
      input: {
        ...syntheticPhysics,
        circuitJson: withProbeAtReceiverDie({ circuitJson: circuit }),
        ibisSources: sources,
      },
      context: port,
    })
    atDie.solveUntilStage("ChannelTransientAnalysisSolver")
    const deck = atDie.experimentsAfter("ChannelNetworkAssemblySolver")[0].deck!
    assert.deepEqual(
      deck.probes.map((p) => p.name),
      result.probes.map((p) => p.name),
      "die waveforms replace pin waveforms under the same names",
    )
    const [pinPair] = result.probes
    const [pair] = deck.probes
    assert.equal(pair.referenceSourceId, pinPair.referenceSourceId)
    assert.notEqual(pair.signalNode, pinPair.signalNode)
    assert.notEqual(pair.referenceNode, "0")
    assert.notEqual(pair.signalNode, pair.referenceNode)
    const netlist = atDie.experimentsAfter("ChannelNetlistSolver")[0].netlist!
    const { pads } = dieNodes({ netlist })
    const withoutNegative = new Map(pads)
    withoutNegative.delete(pinPair.referenceSourceId!)
    assert.throws(
      () =>
        probesAtReceiverDie({
          probes: result.probes,
          pads: withoutNegative,
          receiverPorts: new Set([
            pinPair.signalSourceId,
            pinPair.referenceSourceId!,
          ]),
        }),
      /Missing negative die pad/,
    )
    const routes = result.evidence.routes as RouteEvidence[]
    assert.equal(new Set(routes.map((route) => route.sourceTraceId)).size, 2)
    assert.ok(
      routes.every((route) => route.length_mm > 50),
      "route evidence describes both long bus legs, rather than the termination stubs",
    )
  },
)
