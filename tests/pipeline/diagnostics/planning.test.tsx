import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { Diagnostic, RoutedPipelineSolver } from "../../../src"
import { getSourcePortConnectivityMapFromCircuitJson } from "../../../src/board"
import { listChannelSimulations } from "../../../src/pipeline/channel-simulation-declarations"
import { channelSimulationDurationSeconds } from "../../../src/pipeline/channel-simulation-duration-seconds"
import { signalBits } from "../../../src/pipeline/signal-bits"
import { withChannelSimulationSupplies } from "../../../src/pipeline/supplies"
import { ParallelBus, parallelBusSources } from "../../fixtures/parallel-bus"
import { differentialIbis } from "../../fixtures/routed-visual-fixture"
import {
  prepareChannelSimulations,
  renderSignals,
} from "../../fixtures/signal-render"
import Differential from "../../fixtures/unit-differential"

test("planning preserves structured pin, declaration, timing and supply failures", async () => {
  const circuitJson = await renderSignals({ tree: <Differential reversed /> })
  const solver = new RoutedPipelineSolver({
    input: {
      ...syntheticPhysics,
      circuitJson,
      ibisSources: { "models/sn65hvd72.ibs": differentialIbis },
    },
    context: {
      progress: () => {},
      runSolver: async () => {
        throw Error("unexpected run")
      },
    },
  })
  await assert.rejects(solver.solveAsync(), (error) => {
    const issue = Diagnostic.from(JSON.parse(JSON.stringify(error)))
    assert.equal(issue?.code, "ibis_mapping")
    assert.equal(issue?.subjects.length, 2)
    return true
  })
  const circuit = await renderSignals({
    tree: <ParallelBus neighbourPattern="1" aggressorPattern="0" />,
  })
  const [plan] = prepareChannelSimulations({
    circuit,
    sources: parallelBusSources,
  })
  const { channelSimulation } = plan
  assert.throws(() => listChannelSimulations([...circuit, channelSimulation]), {
    code: "simulation_id",
  })
  assert.throws(
    () =>
      listChannelSimulations(
        circuit.filter(
          (item) => item.type !== "simulation_pcb_transient_channel_simulation",
        ),
      ),
    { code: "simulation_reference" },
  )
  const [signal] = plan.driverReceiverChannels
  assert.throws(
    () =>
      channelSimulationDurationSeconds({
        channelSimulation,
        patterns: [{ ...signal, offset_ms: -Number.EPSILON }],
      }),
    { code: "simulation_start" },
  )
  assert.throws(
    () =>
      signalBits({
        signal: { ...signal, pattern: "prbs7", seed: 1 },
        durationSeconds: Infinity,
      }),
    { code: "simulation_timing" },
  )
  const [pin] = plan.pins.values()
  const options = {
    circuit,
    connectivity: getSourcePortConnectivityMapFromCircuitJson(circuit),
    reference: pin.references.pulldown,
    retained: new Set<string>(),
    rails: new Set<string>(),
  }
  const external = {
    ...pin,
    references: { ...pin.references, external: pin.port },
  }
  assert.throws(
    () =>
      withChannelSimulationSupplies({
        ...options,
        pins: new Map([[pin.port, external]]),
      }),
    { code: "supply_missing", subjects: [{ kind: "record", id: pin.port }] },
  )
  const short = {
    ...pin,
    references: { ...pin.references, pullup: pin.references.pulldown },
  }
  assert.throws(
    () =>
      withChannelSimulationSupplies({
        ...options,
        pins: new Map([[pin.port, short]]),
      }),
    { code: "supply_reference" },
  )
})
