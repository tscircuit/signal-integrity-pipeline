import { simulation } from "@tscircuit/core"
import type { TraceProps } from "@tscircuit/props"
import React from "react"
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
import { Inverter } from "./signal-parts"
import { inverterModelPath } from "./two-trace-plan-input"

/** Centre-to-centre spacing of neighbouring lanes. */
const LANE_PITCH_MM = 0.4
/** Each lane's parts sit this far further out than the previous lane's, so their pads never overlap. */
const PART_STAGGER_MM = 0.8
const TX_X_MM = -5
const RX_X_MM = 5
/** Supply pads all sit on this line, under the top VCC pour. */
const POWER_PAD_Y_MM = 2.6

/** One routed channel: where its parts sit and any bends between them. */
interface Lane {
  name: string
  y: number
  /** Points between the driver and receiver pads, in board coordinates. */
  bends?: { x: number; y: number }[]
  /** The receiver's y when the lane ends somewhere other than where it starts. */
  receiverY?: number
}

/** A solved highlight board and the board as core rendered it. */
interface HighlightBoard {
  root: RoutedPipelineSolver
  circuitJson: CircuitJson
}

/** Draw a four-layer board with one driver and receiver per lane over a solid bottom ground. */
function LanesBoard({ lanes }: { lanes: Lane[] }): React.JSX.Element {
  const width = 2 * (RX_X_MM + PART_STAGGER_MM * lanes.length) + 4
  return (
    <board
      width={width}
      height={16}
      layers={4}
      thickness={1.6}
      fabricatorPreset="jlcpcb_standard"
      routeRemaining={false}
      schematicDisabled
      isViaInPadAllowed
    >
      {lanes.map((lane, index) => (
        <LaneParts key={lane.name} lane={lane} index={index} />
      ))}
      <net name="GND" />
      <net name="VCC" />
      <copperpour
        name="POWER"
        layer="top"
        connectsTo="net.VCC"
        unbroken
        outline={[
          { x: -width / 2, y: POWER_PAD_Y_MM - 0.4 },
          { x: width / 2, y: POWER_PAD_Y_MM - 0.4 },
          { x: width / 2, y: 8 },
          { x: -width / 2, y: 8 },
        ]}
      />
      <copperpour
        name="RETURN"
        layer="bottom"
        connectsTo="net.GND"
        unbroken
        outline={[
          { x: -width / 2, y: -8 },
          { x: width / 2, y: -8 },
          { x: width / 2, y: 8 },
          { x: -width / 2, y: 8 },
        ]}
      />
      <simulation.pcbtransientchannelsimulation
        name="LANES"
        bitRate="100Mbps"
        duration={40e-9}
      >
        {lanes.map((lane, index) => (
          <simulation.pcbdriverreceiverchannel
            key={lane.name}
            name={lane.name}
            driverRef={`.TX${index} > .Y`}
            receiverRef={`.RX${index} > .A`}
            pattern={index === 0 ? "01" : "0"}
          />
        ))}
      </simulation.pcbtransientchannelsimulation>
    </board>
  )
}

/** A lane's driver, receiver and trace; parts step outward with the lane index. */
function LaneParts({
  lane,
  index,
}: {
  lane: Lane
  index: number
}): React.JSX.Element {
  const txX = TX_X_MM - PART_STAGGER_MM * index
  const rxX = RX_X_MM + PART_STAGGER_MM * index
  const rxY = lane.receiverY ?? lane.y
  const pcbPath: NonNullable<TraceProps["pcbPath"]> = [
    `.TX${index} > .Y`,
    ...(lane.bends ?? []).map((point) => ({
      x: point.x - txX,
      y: point.y - lane.y,
    })),
    `.RX${index} > .A`,
  ]
  return (
    <React.Fragment>
      <Inverter
        name={`TX${index}`}
        x={txX}
        y={lane.y}
        driver
        powerY={POWER_PAD_Y_MM - lane.y}
      />
      <Inverter
        name={`RX${index}`}
        x={rxX}
        y={rxY}
        driver={false}
        powerY={POWER_PAD_Y_MM - rxY}
      />
      <trace
        from={`.TX${index} > .Y`}
        to={`.RX${index} > .A`}
        width={0.1}
        pcbPath={pcbPath}
      />
    </React.Fragment>
  )
}

/** Four parallel lanes at a 0.4 mm pitch: DATA on top, three quiet lanes below it. */
export function ParallelLanesBoard(): React.JSX.Element {
  const names = ["DATA", "LANE1", "LANE2", "LANE3"]
  return (
    <LanesBoard
      lanes={names.map((name, index) => ({
        name,
        y: -LANE_PITCH_MM * index,
      }))}
    />
  )
}

/** DATA runs straight; its neighbour runs beside it to x = -1, then bends 2 mm away for the rest of the run. */
export function DivergingNeighborBoard(): React.JSX.Element {
  return (
    <LanesBoard
      lanes={[
        { name: "DATA", y: 0 },
        {
          name: "NEIGHBOR",
          y: -LANE_PITCH_MM,
          bends: [
            { x: -1, y: -LANE_PITCH_MM },
            { x: 0.6, y: -2.4 },
          ],
          receiverY: -2.4,
        },
      ]}
    />
  )
}

/** Synthetic engine IO: every saved node holds 0 V. The highlight tests only read cross-sections, which come from the field solve. */
async function runFlatSolver(request: SolverRequest): ReturnType<RunSolver> {
  const deck = request.files["simulation.cir"]
  const durationSeconds = transientDurationSeconds(deck)
  const times = [0, durationSeconds]
  const raw = formatSpiceVectors([
    { name: "time", type: "time", values: times },
    ...voltageNames(savedVectors(deck)).map((name) => ({
      name: `v(${name})`,
      type: "voltage",
      values: [0, 0],
    })),
  ])
  return { stdout: "", stderr: "", files: { "waveform.raw": raw } }
}

const context: SolverContext = {
  progress: (): void => undefined,
  runSolver: runFlatSolver,
}

/** Render a highlight board through core and solve it with the synthetic engine. */
export async function solveHighlightBoard({
  tree,
}: {
  tree: React.ReactElement
}): Promise<HighlightBoard> {
  const circuitJson = await renderCoreSignals(tree)
  const root = new RoutedPipelineSolver({
    input: {
      ...syntheticPhysics,
      circuitJson,
      ibisSources: { [inverterModelPath]: routedVisualIbis },
      nearbyGapMm: 1,
    },
    context,
  })
  await root.solveAsync()
  return { root, circuitJson }
}
