import { test } from "bun:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import type { SourceTrace } from "circuit-json"
import { RoutedPipelineSolver } from "../../src/pipeline"
import { withIbisCorner } from "../../src/pipeline/with-ibis-corner"
import { dieProbes } from "../../src/simulation/netlist/die-probes"
import { prepareChannelSimulations } from "../fixtures/signal-render"
import { VendorDifferential } from "../fixtures/vendor-differential"
import { renderCoreSignals } from "./core-render"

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
      input: { circuitJson: circuit, ibisSources: sources },
      context: port,
    })
    solver.solveUntilStage("ChannelTransientAnalysisSolver")
    const result = solver.experimentsAfter("ChannelNetworkAssemblySolver")[0]
      .deck!
    assert.equal(
      result.probes.length,
      3,
      "differential receiver and both physical legs",
    )
    assert.match(
      result.deck,
      /R.*120/m,
      "physical termination remains in the circuit",
    )
    const explicit = new RoutedPipelineSolver({
      input: {
        circuitJson: withIbisCorner({
          circuitJson: circuit,
          ibisCorner: "typical",
        }),
        ibisSources: sources,
      },
      context: port,
    })
    explicit.solveUntilStage("ChannelTransientAnalysisSolver")
    const deck = explicit.experimentsAfter("ChannelNetworkAssemblySolver")[0]
      .deck!
    const pair = deck.probes[0]
    const die = deck.probes.find((p) => p.name === `${pair.name}_DIE`)
    assert.ok(die)
    assert.equal(die.referenceSourceId, pair.referenceSourceId)
    assert.notEqual(die.referenceNode, "0")
    assert.notEqual(die.signalNode, die.referenceNode)
    const netlist = explicit.experimentsAfter("ChannelNetlistSolver")[0]
      .netlist!
    const models = netlist.models.map((model) => ({
      ...model,
      source: model.source
        .split("\n")
        .filter((line) => {
          if (!line.startsWith("XBUF")) return true
          const index = line.split(" ")[0].slice("XBUF".length)
          return model.spicePinMapping[`PAD${index}`] !== pair.referenceSourceId
        })
        .join("\n"),
    }))
    assert.throws(
      () => dieProbes({ netlist: { ...netlist, models }, offset: 0 }),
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
