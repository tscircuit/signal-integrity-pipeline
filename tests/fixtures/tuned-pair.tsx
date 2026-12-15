import type { Point } from "circuit-json"
import type { ReactElement } from "react"
import { syntheticPhysics } from "../../examples/synthetic-physics"
import {
  type CircuitJson,
  CopperGeometryExtractionSolver,
} from "../../src/board"
import type { Copper, Dielectric, Rlgc, Scope } from "../../src/model"
import { TransmissionLineRlgcSolver } from "../../src/rlgc"
import { type RouteLadder, routeLadder } from "../../src/simulation"
import {
  CopperTrace,
  copperExperiment,
  renderCopperGeometryBoard,
} from "./copper-geometry-board"

/** Copper search gap around the pair, as the channel plan uses by default, in millimetres. */
const NEARBY_GAP_MM = 1
/** Fastest edge the route ladder resolves, in seconds. */
const RISE_SECONDS = 230e-12
const MATERIALS: Dielectric = {
  ...syntheticPhysics.materials,
  maskThicknessMm: 0.02,
  maskRelativePermittivity: 3.3,
  maskLossTangent: 0.025,
  laminateLossTangent: 0.02,
}
/** Trace width and centre-to-centre pitch of the pair, in millimetres. */
const TRACE_WIDTH_MM = 0.1
const PAIR_PITCH_MM = 0.2
/** Centreline radius of each tuning bend and height of the meander, in millimetres. */
const BEND_RADIUS_MM = 0.5
const MEANDER_HEIGHT_MM = 1
/** Length-tuned routes draw each bend as short straight wires; 30 per bend gives 0.03 to 0.07 mm wires. */
const BEND_WIRES = 30
/** Meander extent, lead ends and pad positions along x, in millimetres. */
const MEANDER_START_X_MM = -3
const MEANDER_BENDS = 6
const LEAD_END_X_MM = 5.5
const PAD_X_MM = 6.5
const PAD_Y_MM = 0.5

/**
 * One semicircular tuning bend from `startX`, over the top when `isTop`, as
 * centreline points. The rational circle parametrisation uses only arithmetic,
 * which rounds the same on every platform, so the snapshot copper is identical
 * everywhere; `Math.sin` and `Math.cos` may differ in the last bit.
 */
function bendPoints({
  startX,
  isTop,
}: {
  startX: number
  isTop: boolean
}): Point[] {
  let centreY = -MEANDER_HEIGHT_MM
  let side = -1
  if (isTop) {
    centreY = MEANDER_HEIGHT_MM
    side = 1
  }
  const centreX = startX + BEND_RADIUS_MM
  const points: Point[] = []
  for (let wire = 0; wire <= BEND_WIRES; wire++) {
    const t = -1 + (2 * wire) / BEND_WIRES
    const cosine = (1 - t * t) / (1 + t * t)
    const sine = (2 * t) / (1 + t * t)
    points.push({
      x: centreX + BEND_RADIUS_MM * sine,
      y: centreY + side * BEND_RADIUS_MM * cosine,
    })
  }
  return points
}

/** Centreline of the tuned pair: straight leads around a meander of semicircular bends. */
function centrelinePoints(): Point[] {
  const meanderEndX = MEANDER_START_X_MM + MEANDER_BENDS * 2 * BEND_RADIUS_MM
  const points: Point[] = [
    { x: -LEAD_END_X_MM, y: 0 },
    { x: MEANDER_START_X_MM, y: 0 },
  ]
  for (let bend = 0; bend < MEANDER_BENDS; bend++) {
    points.push(
      ...bendPoints({
        startX: MEANDER_START_X_MM + bend * 2 * BEND_RADIUS_MM,
        isTop: bend % 2 === 0,
      }),
    )
  }
  points.push({ x: meanderEndX, y: 0 }, { x: LEAD_END_X_MM, y: 0 })
  return points
}

/** Left-hand unit normal of the wire from `start` to `end`. */
function unitNormal({ start, end }: { start: Point; end: Point }): Point {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const length = Math.sqrt(dx * dx + dy * dy)
  return { x: -dy / length, y: dx / length }
}

/**
 * Offset a polyline sideways by `offsetMm` with mitred corners, so both legs
 * stay parallel, then make the points relative to the start pad, as core
 * places `pcbPath` points.
 */
function legPoints({
  points,
  offsetMm,
  startPad,
}: {
  points: readonly Point[]
  offsetMm: number
  startPad: Point
}): Point[] {
  return points.map((point, index) => {
    const before = unitNormal({
      start: points[Math.max(0, index - 1)],
      end: points[Math.max(1, index)],
    })
    const after = unitNormal({
      start: points[Math.min(points.length - 2, index)],
      end: points[Math.min(points.length - 1, index + 1)],
    })
    const sum = { x: before.x + after.x, y: before.y + after.y }
    const sumLength = Math.sqrt(sum.x * sum.x + sum.y * sum.y)
    const mitre = { x: sum.x / sumLength, y: sum.y / sumLength }
    const scale = offsetMm / (mitre.x * before.x + mitre.y * before.y)
    return {
      x: point.x + scale * mitre.x - startPad.x,
      y: point.y + scale * mitre.y - startPad.y,
    }
  })
}

/**
 * A length-tuned differential pair on top: P on the SIGNAL net and N on OTHER,
 * fanning out to separate pads and meandering through six semicircular bends.
 */
export function TunedPair(): ReactElement {
  const centreline = centrelinePoints()
  const pPoints = legPoints({
    points: centreline,
    offsetMm: -PAIR_PITCH_MM / 2,
    startPad: { x: -PAD_X_MM, y: -PAD_Y_MM },
  })
  const nPoints = legPoints({
    points: centreline,
    offsetMm: PAIR_PITCH_MM / 2,
    startPad: { x: -PAD_X_MM, y: PAD_Y_MM },
  })
  return (
    <>
      <CopperTrace
        name="P"
        startX={-PAD_X_MM}
        endX={PAD_X_MM}
        startY={-PAD_Y_MM}
        width={TRACE_WIDTH_MM}
        points={pPoints}
      />
      <CopperTrace
        name="N"
        net="net.OTHER"
        startX={-PAD_X_MM}
        endX={PAD_X_MM}
        startY={PAD_Y_MM}
        width={TRACE_WIDTH_MM}
        points={nPoints}
      />
    </>
  )
}

/** The tuned pair's extracted copper, solved sections and route ladder: the inputs of `routeOblique`. */
export interface TunedPairRoute {
  circuit: CircuitJson
  geometry: Copper
  extracted: Rlgc
  ladder: RouteLadder
  scope: Scope
  materials: Dielectric
}

/** Render the tuned pair over a ground pour on inner1 and solve its copper sections. */
export async function routeTunedPair(): Promise<TunedPairRoute> {
  const circuit = await renderCopperGeometryBoard({
    children: <TunedPair />,
    reference: <copperpour connectsTo="net.GND" layer="inner1" unbroken />,
  })
  const input = copperExperiment({ circuit, distanceMm: NEARBY_GAP_MM })
  const geometrySolver = new CopperGeometryExtractionSolver(input)
  geometrySolver.solve()
  const experiment = geometrySolver.getOutput()
  const rlgcSolver = new TransmissionLineRlgcSolver({
    ...experiment,
    materials: MATERIALS,
    artifactPrefix: "tuned-pair",
  })
  rlgcSolver.solve()
  const extracted = rlgcSolver.getOutput().rlgc
  const geometry = experiment.copper
  if (!extracted || !geometry) {
    throw new Error("Expected the tuned pair's copper and solved sections")
  }
  const ladder = routeLadder({
    extracted,
    endpoint: ({ wire, point }) => `n${wire.wireIndex}_${point.join("_")}`,
    riseSeconds: RISE_SECONDS,
  })
  return {
    circuit,
    geometry,
    extracted,
    ladder,
    scope: input.scope,
    materials: MATERIALS,
  }
}
