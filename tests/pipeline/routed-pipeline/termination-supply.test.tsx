import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { renderSignals } from "../../fixtures/signal-render"
import {
  TERMINATION_VOLTS,
  TerminatedLineBoard,
} from "../../fixtures/terminated-line-board"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"

/** The LVC1G04 pull-up and pull-down impedances differ slightly. */
const SYMMETRY_TOLERANCE_V = 0.05

/** The package and the resistor's pad stub keep a small reflection; an open line overshoots by volts. */
const OVERSHOOT_LIMIT_V = 0.2

/** The 01 pattern switches at 10 ns. */
const EDGE_SECONDS = 10e-9

test.skipIf(!Bun.which("ngspice") || !vendorAvailable("sn74lvc1g04.ibs"))(
  "a termination supply reached only through its resistor drives the resistor's far end",
  async () => {
    const circuitJson = await renderSignals({
      tree: <TerminatedLineBoard terminated />,
      expectedErrors: ["pcb_port_not_connected_error"],
    })
    const solver = new RoutedPipelineSolver({
      input: {
        ...syntheticPhysics,
        circuitJson,
        ibisSources: {
          "models/sn74lvc1g04.ibs": await loadVendorModel(vendorModels.cmos),
        },
      },
      context: { runSolver: createNativeSolver(), progress: () => undefined },
    })
    await solver.solveAsync()
    const [{ capture }] = solver.getOutput().channelSimulations
    const pad = capture.probes.find((probe) => probe.name === "DATA_0")!
    const levels = pad.voltageLevels
    const edge = capture.timestampsSeconds.findIndex((t) => t >= EDGE_SECONDS)
    const low = levels[edge - 1]
    const high = levels.at(-1)!
    assert.ok(
      Math.abs(high - TERMINATION_VOLTS - (TERMINATION_VOLTS - low)) <
        SYMMETRY_TOLERANCE_V,
      `low ${low} V and high ${high} V are not centred on ${TERMINATION_VOLTS} V`,
    )
    const peak = Math.max(...levels.slice(edge))
    assert.ok(
      peak - high < OVERSHOOT_LIMIT_V,
      `peak ${peak} V overshoots ${high} V`,
    )
  },
  60000,
)
