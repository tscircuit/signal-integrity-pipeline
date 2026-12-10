import { expect } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import type {
  PcbFabricationNotePath,
  PcbFabricationNoteText,
} from "circuit-json"
import type { CircuitJson, TraceWire } from "../../src/board"
import type { Copper, Rlgc, Scope } from "../../src/model"
import type { routeOblique } from "../../src/simulation"
import "./extend-expect-circuit-snapshot"

/** Millimetres in a metre and picofarads in a farad, for the legend. */
const MM_PER_METRE = 1000
const PICOFARADS_PER_FARAD = 1e12
/** A wire may face the other leg over its own length; section ends are rounded to 1e-7 mm. */
const LENGTH_TOLERANCE_MM = 1e-7
const LEGEND_FONT_MM = 0.42
const LEGEND_MARGIN_MM = 0.7
const LEGEND_LINE_MM = 0.6
const FACING_COLOR = "#79edb8"
const OVERCHARGED_COLOR = "#ff5c5c"

/** P–N capacitance the channel model charges to the tuned pair, and the wires charged beyond their length. */
export interface TunedPairCoupling {
  obliqueCapacitanceF: number
  sectionCapacitanceF: number
  /** The pair's largest solved mutual capacitance per length times the P leg length. */
  parallelBoundF: number
  overchargedWireIndices: TraceWire["wireIndex"][]
}

/** Sum the P–N capacitance of the solved sections and of the oblique encounters. */
export function tunedPairCoupling({
  copper,
  rlgc,
  scope,
  oblique,
}: {
  copper: Copper
  rlgc: Rlgc
  scope: Scope
  oblique: ReturnType<typeof routeOblique>
}): TunedPairCoupling {
  const [pPcbTraceId] = scope.channelPcbTraceIds
  const pWire = copper.wires.find((wire) => wire.pcbTraceId === pPcbTraceId)
  assert.ok(pWire)
  const facedMm = copper.wires.map(() => 0)
  let sectionCapacitanceF = 0
  let mutualPerMetre = 0
  for (const section of rlgc.solvedWireSections) {
    const lengthMm = section.endMm - section.startMm
    const capacitances = section.rlgcMatrices.capacitanceFaradsPerMeter
    for (const [pIndex, p] of section.wires.entries()) {
      for (const [nIndex, n] of section.wires.entries()) {
        if (p.sourceTraceId !== pWire.sourceTraceId) continue
        if (n.sourceTraceId === pWire.sourceTraceId) continue
        const mutual = -capacitances[pIndex][nIndex]
        sectionCapacitanceF += (mutual * lengthMm) / MM_PER_METRE
        mutualPerMetre = Math.max(mutualPerMetre, mutual)
      }
    }
    const traces = new Set(section.wires.map((wire) => wire.sourceTraceId))
    if (traces.size < 2) continue
    for (const wire of section.wires) {
      facedMm[wire.wireIndex] += lengthMm
    }
  }
  let obliqueCapacitanceF = 0
  for (const record of oblique.records) {
    if (record.capacitanceF === undefined) continue
    obliqueCapacitanceF += record.capacitanceF
    for (const wireIndex of record.wires) {
      facedMm[wireIndex] += record.lengthMm ?? 0
    }
  }
  const pLengthMm = copper.wires
    .filter((wire) => wire.sourceTraceId === pWire.sourceTraceId)
    .reduce(
      (sum, wire) => sum + wire.longitudinalMaxMm - wire.longitudinalMinMm,
      0,
    )
  const overchargedWireIndices = copper.wires
    .filter(
      (wire) =>
        facedMm[wire.wireIndex] >
        wire.longitudinalMaxMm - wire.longitudinalMinMm + LENGTH_TOLERANCE_MM,
    )
    .map((wire) => wire.wireIndex)
  return {
    obliqueCapacitanceF,
    sectionCapacitanceF,
    parallelBoundF: (mutualPerMetre * pLengthMm) / MM_PER_METRE,
    overchargedWireIndices,
  }
}

/** Format a capacitance in picofarads for the legend. */
function picofarads(capacitanceF: number): string {
  return `${(capacitanceF * PICOFARADS_PER_FARAD).toFixed(2)} pF`
}

/** Snapshot the pair with each wire coloured by whether it is charged beyond its own length. */
export function expectTunedPairCouplingSnapshot({
  circuit,
  copper,
  coupling,
  testPath,
}: {
  circuit: CircuitJson
  copper: Copper
  coupling: TunedPairCoupling
  testPath: string
}): void {
  const [board] = cju([...circuit]).pcb_board.list()
  assert.ok(board?.height)
  const legendTop = board.center.y + board.height / 2 - LEGEND_MARGIN_MM
  const overcharged = new Set(coupling.overchargedWireIndices)
  const paths: PcbFabricationNotePath[] = copper.wires.map((wire) => {
    let color = FACING_COLOR
    if (overcharged.has(wire.wireIndex)) color = OVERCHARGED_COLOR
    return {
      type: "pcb_fabrication_note_path",
      pcb_fabrication_note_path_id: `wire_${wire.wireIndex}`,
      layer: "top",
      color,
      route: [
        { x: wire.startPoint[0], y: wire.startPoint[1] },
        { x: wire.endPoint[0], y: wire.endPoint[1] },
      ],
      stroke_width: wire.widthMm,
    }
  })
  const lines = [
    `P-N coupling charged: oblique ${picofarads(coupling.obliqueCapacitanceF)} + parallel sections ${picofarads(coupling.sectionCapacitanceF)}`,
    `Fully parallel pair of the same length: ${picofarads(coupling.parallelBoundF)}`,
    `Red wires: ${overcharged.size} of ${copper.wires.length} face the other leg over more than their own length`,
  ]
  const captions: PcbFabricationNoteText[] = lines.map((text, index) => ({
    type: "pcb_fabrication_note_text",
    pcb_fabrication_note_text_id: `legend_${index}`,
    pcb_component_id: "",
    layer: "top",
    font: "tscircuit2024",
    font_size: LEGEND_FONT_MM,
    text,
    color: "#ffffff",
    anchor_alignment: "center",
    anchor_position: {
      x: board.center.x,
      y: legendTop - index * LEGEND_LINE_MM,
    },
  }))
  expect([...circuit, ...paths, ...captions]).toMatchPcbSnapshot(testPath)
}
