import { test } from "bun:test"
import assert from "node:assert/strict"
import {
  CopperGeometryExtractionSolver,
  type CopperPoint,
  type TraceWire,
} from "../../../src/board"
import type { Snapshot } from "../../../src/kernel"
import { TransmissionLineRlgcSolver } from "../../../src/rlgc"
import { routeLadder } from "../../../src/simulation"
import {
  CopperTrace,
  getCopperGeometryExtractionInput,
  renderCopperGeometryBoard,
} from "../../fixtures/copper-geometry-board"

/** Coordinate rounding matching route-ladder endpoint keys (mm). */
const ENDPOINT_PRECISION = 6

/** Rise time yielding multiple uniform arc cells across the 10 mm main trace. */
const RISE_SECONDS = 100e-12

/** Assign one stable node name per layer and rounded board point. */
function createCoordinateEndpoint(): (input: {
  wire: Snapshot<TraceWire>
  point: Snapshot<CopperPoint>
}) => string {
  const nodes = new Map<string, string>()
  return ({ wire, point }) => {
    const coordinates = point
      .map((value) => value.toFixed(ENDPOINT_PRECISION))
      .join(",")
    const key = `${wire.layer}:${coordinates}`
    const existing = nodes.get(key)
    if (existing !== undefined) return existing
    const node = `route${nodes.size}`
    nodes.set(key, node)
    return node
  }
}

/** Collect every SPICE node attached to stamped ladder elements. */
function ladderCircuitNodes(lines: readonly string[]): Set<string> {
  const nodes = new Set<string>()
  for (const line of lines) {
    const [, firstNode, secondNode] = line.split(" ")
    if (firstNode) nodes.add(firstNode)
    if (secondNode) nodes.add(secondNode)
  }
  return nodes
}

test("preserves union join target and source nodes on equal-width merged runs", async () => {
  const circuit = await renderCopperGeometryBoard({
    children: (
      <>
        <CopperTrace name="Main" width={0.6} startX={-5} endX={5} startY={0} />
        <CopperTrace
          name="Overlap"
          width={0.2}
          startX={-2}
          startY={2}
          endX={2}
          endY={2}
          points={[
            { x: 0, y: -1.9 },
            { x: 4, y: -1.9 },
          ]}
        />
      </>
    ),
  })
  const geometrySolver = new CopperGeometryExtractionSolver(
    getCopperGeometryExtractionInput({
      circuit,
      required: ["MainStart", "MainEnd", "OverlapStart", "OverlapEnd"],
    }),
  )
  geometrySolver.solve()
  const copperGeometry = geometrySolver.getOutput().value
  const joinedWire = copperGeometry.geometry.wires.find(
    (wire) => (wire.joins?.length ?? 0) > 0,
  )
  assert(joinedWire?.joins?.length === 2)
  const mainWires = copperGeometry.geometry.wires.filter(
    (wire) => wire.pcbTraceId === joinedWire.pcbTraceId,
  )
  assert.equal(mainWires.length, 3)
  assert(mainWires.every((wire) => wire.widthMm === joinedWire.widthMm))

  const rlgcSolver = new TransmissionLineRlgcSolver({
    copperGeometry,
    artifactPrefix: "test",
  })
  rlgcSolver.solve()
  const extracted = rlgcSolver.getOutput().value

  const endpoint = createCoordinateEndpoint()
  const joinNodes = joinedWire.joins.map((join) => ({
    fromNode: endpoint({ wire: joinedWire, point: join.fromPoint }),
    toNode: endpoint({ wire: joinedWire, point: join.toPoint }),
  }))

  const ladder = routeLadder({
    extracted,
    endpoint,
    riseSeconds: RISE_SECONDS,
  })
  const stampedNodes = ladderCircuitNodes(ladder.lines)
  const mergedWireNodes = new Set(
    (ladder.wireNodes.get(joinedWire.wireIndex) ?? []).map(
      (record) => record.node,
    ),
  )

  for (const { fromNode, toNode } of joinNodes) {
    assert.ok(
      stampedNodes.has(fromNode),
      `expected union join source node ${fromNode} in ladder lines`,
    )
    assert.ok(
      stampedNodes.has(toNode),
      `expected union join target node ${toNode} in ladder lines`,
    )
    assert.ok(
      mergedWireNodes.has(toNode),
      `expected union join target node ${toNode} in wireNodes`,
    )
  }
})
