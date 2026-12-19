import { simulation } from "@tscircuit/core"
import React from "react"
import { TwoTraceBoard } from "../../examples/routed/two-trace-board"
import { syntheticPhysics } from "../../examples/synthetic-physics"
import type { CircuitJson } from "../../src/board"
import { formatSpiceVectors } from "../../src/observation"
import { RoutedPipelineSolver } from "../../src/pipeline"
import type { SolverContext } from "../../src/solver"
import { renderCoreSignals } from "../support/core-render"
import {
  savedVectors,
  transientDurationSeconds,
  voltageNames,
} from "./routed-deck"

import { routedVisualIbis } from "./routed-visual-fixture"

/** The simulation plan shown by the two-trace SVG and stage-one PNG. */
export const twoTracePlanCaption =
  "Two parallel traces carry DATA from TX0 to RX0 and VICTIM from TX1 to RX1. This test checks that both paths pass with their nearby copper included."

/** A solved pipeline over the synthetic routed board. */
interface RoutedVisualFixture {
  root: RoutedPipelineSolver
  /** The board as core rendered it, before the pipeline prepares each experiment. */
  circuitJson: CircuitJson
}

const fixtures = new Map<number, Promise<RoutedVisualFixture>>()

/** Use the same channel rate and duration for both visual fixture variants. */
const FIXTURE_BIT_RATE = "400Mbps"
const FIXTURE_DURATION_SECONDS = 4e-9
/** Include both traces in the synthetic field extraction. */
const FIXTURE_SCOPE_DISTANCE_MM = 1
/** Replace the default simulation with the requested number of independent experiments. */
function multiChannelSimulationBoard({
  board,
  count,
}: {
  board: ReturnType<typeof TwoTraceBoard>
  count: number
}): ReturnType<typeof TwoTraceBoard> {
  const children = React.Children.toArray(board.props.children).filter(
    (child) =>
      !React.isValidElement(child) ||
      child.type !== simulation.pcbtransientchannelsimulation,
  )
  const names = Array.from({ length: count }, (_, i) => `BLOCK${i}`)
  const channelSimulations = names.map((name, i) => (
    <simulation.pcbtransientchannelsimulation
      key={name}
      name={name}
      bitRate={FIXTURE_BIT_RATE}
      duration={FIXTURE_DURATION_SECONDS}
      aggressorPattern="0"
    >
      <simulation.pcbdriverreceiverchannel
        name={`DATA${i}`}
        driverRef={`.TX${i % 2} > .Y`}
        receiverRef={`.RX${i % 2} > .A`}
        pattern="01"
      />
    </simulation.pcbtransientchannelsimulation>
  ))
  return React.cloneElement(board, {}, ...children, ...channelSimulations)
}

/** Return one of the synthetic voltage series shown in the drawings. */
function fixtureVoltage(probe: number): number[] {
  if (probe === 0) return [0, 0.8, 2.1, 1.5, 1.5]
  if (probe === 1) return [0, 0.1, -0.5, 0.05, 0]
  return [3.3, 3.3, 3.3, 3.3, 3.3]
}

// Synthetic engine IO for drawing only.
const context: SolverContext = {
  progress: (): void => undefined,
  runSolver: async (request) => {
    const deck = request.files["simulation.cir"]
    const durationSeconds = transientDurationSeconds(deck)
    const names = voltageNames(savedVectors(deck))
    const times = [
      0,
      durationSeconds * 0.2,
      durationSeconds * 0.21,
      durationSeconds * 0.25,
      durationSeconds,
    ]
    const raw = formatSpiceVectors([
      { name: "time", type: "time", values: times },
      ...names.map((name, i) => {
        // With one signal the second saved node is the supply, not a victim.
        let probe = i
        if (names.length === 2 && i === 1) probe = 2
        return {
          name: `v(${name})`,
          type: "voltage",
          values: fixtureVoltage(probe),
        }
      }),
    ])
    return { stdout: "", stderr: "", files: { "waveform.raw": raw } }
  },
}

/** Render and solve the visual fixture with original drawing-only model tables. */
async function solveVisualFixture(
  channelSimulations: number,
): Promise<RoutedVisualFixture> {
  const board = TwoTraceBoard({
    "bit-rate": FIXTURE_BIT_RATE,
    "duration-seconds": FIXTURE_DURATION_SECONDS,
  })
  let tree = board
  if (channelSimulations !== 1)
    tree = multiChannelSimulationBoard({ board, count: channelSimulations })
  const circuitJson = await renderCoreSignals(tree)
  const root = new RoutedPipelineSolver({
    input: {
      ...syntheticPhysics,
      circuitJson,
      ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
      nearbyGapMm: FIXTURE_SCOPE_DISTANCE_MM,
    },
    context,
  })
  await root.solveAsync()
  return { root, circuitJson }
}

/** Use the single-channel simulation fixture unless a test requests a different count. */
const DEFAULT_VISUAL_CHANNEL_SIMULATION_COUNT = 1

/** Solve real TwoTraceBoard TSX once per channel simulation count in each test file. */
export function routedVisualFixture(
  channelSimulations: number = DEFAULT_VISUAL_CHANNEL_SIMULATION_COUNT,
): Promise<RoutedVisualFixture> {
  const existing = fixtures.get(channelSimulations)
  if (existing) return existing
  const fixture = solveVisualFixture(channelSimulations)
  fixtures.set(channelSimulations, fixture)
  return fixture
}

export { assertPlanDrawingSnapshot } from "./plan-drawing-snapshot"
