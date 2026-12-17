import { simulation } from "@tscircuit/core"
import React from "react"
import { TwoTraceBoard } from "../../examples/routed/two-trace-board"
import { syntheticPhysics } from "../../examples/synthetic-physics"
import type { CircuitJson } from "../../src/board"
import { formatSpiceVectors } from "../../src/observation"
import { RoutedPipelineSolver } from "../../src/pipeline"
import type { RunSolver, SolverContext, SolverRequest } from "../../src/solver"
import { renderCoreSignals } from "../support/core-render"
import {
  savedVectors,
  transientDurationSeconds,
  voltageNames,
} from "./routed-deck"
import { routedVisualIbis } from "./routed-visual-fixture"

/** Sixteen bits with every run length from one to three, so the eye has both edges and settled levels. */
const EYE_PATTERN = "0010011011100010"
const EYE_BIT_RATE_BPS = 100e6
const EYE_UNIT_INTERVAL_SECONDS = 1 / EYE_BIT_RATE_BPS
const EYE_DURATION_SECONDS = EYE_PATTERN.length * EYE_UNIT_INTERVAL_SECONDS
const SAMPLES_PER_UNIT_INTERVAL = 40
/** Receiver settling time constant of the synthetic response, as a fraction of a unit interval. */
const SETTLING_TIME_CONSTANT_UI = 0.2
const HIGH_VOLTS = 3.3

/** A solved pipeline whose board declares an eye diagram over the DATA channel. */
interface EyeDiagramFixture {
  root: RoutedPipelineSolver
  /** The board as core rendered it, including its `simulation_eye_diagram`. */
  circuitJson: CircuitJson
}

/** The DATA receiver's synthetic response: a first-order settle toward each bit's level. */
function receiverVolts({ times }: { times: number[] }): number[] {
  const step = EYE_UNIT_INTERVAL_SECONDS / SAMPLES_PER_UNIT_INTERVAL
  const keep = Math.exp(
    -step / (SETTLING_TIME_CONSTANT_UI * EYE_UNIT_INTERVAL_SECONDS),
  )
  const volts = [0]
  for (const time of times.slice(1)) {
    const bit = Math.min(
      EYE_PATTERN.length - 1,
      Math.floor(time / EYE_UNIT_INTERVAL_SECONDS - 1e-9),
    )
    const target = EYE_PATTERN[bit] === "1" ? HIGH_VOLTS : 0
    const previous = volts[volts.length - 1]
    volts.push(target + (previous - target) * keep)
  }
  return volts
}

/** Synthetic engine IO: the DATA receiver settles toward each bit, the quiet victim stays at 0 V and rails at 3.3 V. */
async function runSyntheticSolver(
  request: SolverRequest,
): ReturnType<RunSolver> {
  const deck = request.files["simulation.cir"]
  const durationSeconds = transientDurationSeconds(deck)
  const count = Math.round(
    (durationSeconds / EYE_UNIT_INTERVAL_SECONDS) * SAMPLES_PER_UNIT_INTERVAL,
  )
  const times = Array.from(
    { length: count + 1 },
    (_, i) => (i * durationSeconds) / count,
  )
  const names = voltageNames(savedVectors(deck))
  const levels = [
    receiverVolts({ times }),
    times.map(() => 0),
    ...names.slice(2).map(() => times.map(() => HIGH_VOLTS)),
  ]
  const raw = formatSpiceVectors([
    { name: "time", type: "time", values: times },
    ...names.map((name, i) => ({
      name: `v(${name})`,
      type: "voltage",
      values: levels[i],
    })),
  ])
  return { stdout: "", stderr: "", files: { "waveform.raw": raw } }
}

const context: SolverContext = {
  progress: (): void => undefined,
  runSolver: runSyntheticSolver,
}

/** Render TwoTraceBoard with a 16-bit DATA pattern and a `<simulation.eyediagram>`, then solve it with the synthetic engine. */
export async function eyeDiagramFixture(): Promise<EyeDiagramFixture> {
  const board = TwoTraceBoard({
    "bit-rate": `${EYE_BIT_RATE_BPS / 1e6}Mbps`,
    "data-pattern": EYE_PATTERN,
    "duration-seconds": EYE_DURATION_SECONDS,
  })
  const tree = React.cloneElement(
    board,
    {},
    ...React.Children.toArray(board.props.children),
    <simulation.eyediagram
      key="eye"
      name="DATA_EYE"
      simulationRef="TWO"
      channelRef={["DATA"]}
    />,
  )
  const circuitJson = await renderCoreSignals(tree)
  const root = new RoutedPipelineSolver({
    input: {
      ...syntheticPhysics,
      circuitJson,
      ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
      nearbyGapMm: 1,
    },
    context,
  })
  await root.solveAsync()
  return { root, circuitJson }
}
