import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import {
  type CopperPoint,
  channelCopperScope,
  extractCopperGeometry,
  getSourcePortConnectivityMapFromCircuitJson,
  sourceNetMembers,
} from "../../src/board"
import { routeTransitions, terminalInductance } from "../../src/simulation"
import { nativeChannel } from "../fixtures/native-channel"

const line = [
  [0.55e-6, 0.22e-6],
  [0.22e-6, 0.55e-6],
]
const positions: CopperPoint[] = [
  [0, 0],
  [0, 0.3],
]
const terminal = {
  height: 0.4,
  width: 0.15,
  depth: 0.075,
  positions,
  perLength: line,
}

test("estimates vertical terminal coupling", () => {
  const matrix = terminalInductance(terminal)
  assert.ok(matrix[0][0] > 0.09e-9 && matrix[0][0] < 0.11e-9)
  assert.ok(matrix[0][1] > 0.01e-9 && matrix[0][1] < 0.025e-9)
})

test("keeps terminal coupling reciprocal", () => {
  const matrix = terminalInductance(terminal)
  assert.equal(matrix[0][1], matrix[1][0])
})

test("scales inductance with terminal dimensions", () => {
  const matrix = terminalInductance(terminal)
  const scaled = terminalInductance({
    height: 0.8,
    width: 0.3,
    depth: 0.15,
    positions: [
      [0, 0],
      [0, 0.6],
    ],
    perLength: line,
  })
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      assert.ok(Math.abs(scaled[i][j] - 2 * matrix[i][j]) < 1e-24)
    }
  }
})

test("rejects zero terminal height", () => {
  assert.throws(
    () => terminalInductance({ ...terminal, height: 0 }),
    /dimensions/,
  )
})

test("rejects overlapping terminal posts", () => {
  assert.throws(
    () =>
      terminalInductance({
        ...terminal,
        positions: [
          [0, 0],
          [0, 0.1],
        ],
      }),
    /overlap/,
  )
})

test("subtracts rounded-rectangle corner fillets and stamps all contacting pads on a port", async () => {
  const circuit = await nativeChannel({ vias: true })
  const db = cju(circuit)
  const [source] = db.source_trace.list({ display_name: "DQ_ROUTE" })
  const dqSource =
    source ??
    db.source_trace
      .list()
      .find((entry) => entry.connected_source_net_ids.length === 0)!
  const [txSourcePortId, rxSourcePortId] = dqSource.connected_source_port_ids
  const txPort = db.pcb_port.getWhere({ source_port_id: txSourcePortId })!
  const rxPort = db.pcb_port.getWhere({ source_port_id: rxSourcePortId })!
  const txPad = circuit.find(
    (e) => e.type === "pcb_smtpad" && e.pcb_port_id === txPort.pcb_port_id,
  )!
  const rxPad = circuit.find(
    (e) => e.type === "pcb_smtpad" && e.pcb_port_id === rxPort.pcb_port_id,
  )!
  if (
    txPad.type !== "pcb_smtpad" ||
    txPad.shape !== "rect" ||
    rxPad.type !== "pcb_smtpad" ||
    rxPad.shape !== "rect"
  ) {
    throw new Error("expected rect pads")
  }
  txPad.corner_radius = 0.08
  circuit.push({
    ...rxPad,
    pcb_smtpad_id: "pcb_smtpad_rx_secondary",
    width: 0.2,
    height: 0.2,
    rect_border_radius: 0.05,
  })

  const groundNet = db.source_net.getWhere({ name: "GND" })!
  const connectivity = getSourcePortConnectivityMapFromCircuitJson(circuit)
  const scope = channelCopperScope({
    circuit,
    connectivity,
    channelSourceIds: sourceNetMembers({
      connectivity,
      memberId: txSourcePortId,
    }),
    referenceSourceIds: sourceNetMembers({
      connectivity,
      memberId: groundNet.source_net_id,
    }),
    railSourceIds: new Set(),
    distanceMm: 1,
  })
  const geometry = extractCopperGeometry({ circuit, copperScope: scope })
  const transitions = routeTransitions({
    circuit,
    scope,
    geometry,
    endpoint: ({ wire, point }) => `${wire.layer}_${point.join("_")}`,
    groundPort: groundNet.source_net_id,
  })

  const padRecords = transitions.records.filter(
    (record) => record.kind === "pad",
  )
  assert.equal(padRecords.length, 3)
  const txRecord = padRecords.find(
    (record) => record.id === txPad.pcb_smtpad_id,
  )
  const rxSecondaryRecord = padRecords.find(
    (record) => record.id === "pcb_smtpad_rx_secondary",
  )
  assert.ok(txRecord)
  assert.ok(rxSecondaryRecord)
  const expectedTxArea = 0.3 * 0.3 - (4 - Math.PI) * 0.08 ** 2
  const expectedRxSecondaryArea = 0.2 * 0.2 - (4 - Math.PI) * 0.05 ** 2
  assert.ok(Math.abs((txRecord.areaMm2 as number) - expectedTxArea) < 1e-12)
  assert.ok(
    Math.abs((rxSecondaryRecord.areaMm2 as number) - expectedRxSecondaryArea) <
      1e-12,
  )
})

test("selects the layer-spanning barrel when stacked blind vias share coordinates", async () => {
  const circuit = await nativeChannel({ vias: true })
  const db = cju(circuit)
  const dqTrace = circuit.find(
    (e) =>
      e.type === "pcb_trace" && e.route.some((p) => p.route_type === "via"),
  )!
  if (dqTrace.type !== "pcb_trace") throw new Error("expected trace")
  const signalVia = circuit.find(
    (e) => e.type === "pcb_via" && e.pcb_trace_id === dqTrace.pcb_trace_id,
  )!
  if (signalVia.type !== "pcb_via") throw new Error("expected via")
  circuit.unshift({
    ...signalVia,
    pcb_via_id: "pcb_via_stacked_other_span",
    pcb_trace_id: undefined,
    layers: ["inner2", "bottom"],
    hole_diameter: 0.35,
    outer_diameter: 0.65,
  })

  const dqSource = db.source_trace.get(dqTrace.source_trace_id!)!
  const groundNet = db.source_net.getWhere({ name: "GND" })!
  const connectivity = getSourcePortConnectivityMapFromCircuitJson(circuit)
  const scope = channelCopperScope({
    circuit,
    connectivity,
    channelSourceIds: sourceNetMembers({
      connectivity,
      memberId: dqSource.connected_source_port_ids[0],
    }),
    referenceSourceIds: sourceNetMembers({
      connectivity,
      memberId: groundNet.source_net_id,
    }),
    railSourceIds: new Set(),
    distanceMm: 1,
  })
  const geometry = extractCopperGeometry({ circuit, copperScope: scope })
  const transitions = routeTransitions({
    circuit,
    scope,
    geometry,
    endpoint: ({ wire, point }) => `${wire.layer}_${point.join("_")}`,
    groundPort: groundNet.source_net_id,
  })
  const viaIds = transitions.records
    .filter((record) => record.kind === "via")
    .map((record) => record.id)
  assert.ok(!viaIds.includes("pcb_via_stacked_other_span"))
  assert.ok(viaIds.includes(signalVia.pcb_via_id))
})
