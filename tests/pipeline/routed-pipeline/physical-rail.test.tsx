import { test } from "bun:test"
import assert from "node:assert/strict"
import React from "react"
import { TwoTraceBoard } from "../../../examples/routed/two-trace-board"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { renderSignals } from "../../fixtures/signal-render"
import { inverterModelPath } from "../../fixtures/two-trace-plan-input"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"

test.skipIf(!Bun.which("ngspice") || !vendorAvailable("sn74lvc1g04.ibs"))(
  "a physical supply reaches package rails without an optional feed",
  async () => {
    const board = TwoTraceBoard({
      "bit-rate": "100Mbps",
      "duration-seconds": 18e-9,
      "data-pattern": "01",
    })
    const circuitJson = await renderSignals({
      tree: React.cloneElement(
        board,
        {},
        <>
          {board.props.children}
          <voltagesource
            name="REG"
            voltage={3.25}
            peakToPeakVoltage={0.05}
            waveShape="square"
            dutyCycle={0.5}
            frequency="50MHz"
            riseTime="500ps"
            fallTime="500ps"
            connections={{ pin1: "net.VCC", pin2: "net.GND" }}
          />
        </>,
      ),
      expectedErrors: ["pcb_port_not_connected_error"],
    })
    const solver = new RoutedPipelineSolver({
      input: {
        ...syntheticPhysics,
        circuitJson,
        ibisSources: {
          [inverterModelPath]: await loadVendorModel(vendorModels.cmos),
        },
      },
      context: { runSolver: createNativeSolver(), progress: () => undefined },
    })
    await solver.solveAsync()
    const [{ compiled, capture }] = solver.getOutput().channelSimulations
    const withFeed = new RoutedPipelineSolver({
      input: {
        ...solver.inputProblem,
        supplyImpedance: { resistanceOhms: 1, inductanceH: 1e-9 },
      },
      context: solver.context,
    })
    withFeed.solveUntilStage("ChannelTransientAnalysisSolver")
    const [trial] = withFeed.experimentsAfter("ChannelNetworkAssemblySolver")
    assert.ok(!trial.deck!.deck.includes("RFEEDPHYSICAL"))
    assert.ok(!trial.deck!.probes.some((p) => p.name.startsWith("SUPPLY_")))
    assert.ok(!compiled.deck.includes("VDIE"))
    assert.ok(
      (compiled.evidence.warnings as string[]).some((w) =>
        w.includes("explicit 3.25 V differs from IBIS reference 3.3 V"),
      ),
    )
    const rail = capture.probes.find((p) => p.name === "DIE_RAIL_0_0")!
    assert.ok(Math.abs(rail.voltageLevels[0] - 3.225) < 0.001)
    const settled = capture.timestampsSeconds.findIndex((t) => t > 8e-9)
    assert.ok(Math.abs(rail.voltageLevels[settled] - 3.275) < 0.01)
    assert.ok(
      !capture.probes.some((p) => p.name.endsWith("_DIE")),
      "receivers stay at their pins unless the block asks for the die",
    )
  },
  30000,
)
