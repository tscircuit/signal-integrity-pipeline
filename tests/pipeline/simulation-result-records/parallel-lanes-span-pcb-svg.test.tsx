import { expect, test } from "bun:test"
import type { SimulationPcbTraceCrossSection } from "circuit-json"
import { convertCircuitJsonToPcbSvg } from "circuit-to-svg"
import "../../fixtures/extend-expect-circuit-snapshot"
import {
  ParallelLanesBoard,
  solveHighlightBoard,
} from "../../fixtures/highlight-boards"
import { simulationResultCircuitJson } from "../../fixtures/simulation-result-circuit-json"

test("DATA’s span across four parallel lanes highlights every lane in its field solve", async () => {
  const fixture = await solveHighlightBoard({ tree: <ParallelLanesBoard /> })
  const circuitJson = simulationResultCircuitJson(fixture)
  // DATA runs along y = 0; this span starts at x = -5 mm.
  const [crossSection] = circuitJson.filter(
    (record): record is SimulationPcbTraceCrossSection =>
      record.type === "simulation_pcb_trace_cross_section" &&
      record.start.y === 0 &&
      record.start.x === -5,
  )
  expect(crossSection.conductors).toHaveLength(4)
  expect(
    convertCircuitJsonToPcbSvg(circuitJson, {
      highlightedPcbTraceIds: crossSection.conductors.map(
        (conductor) => conductor.pcb_trace_id,
      ),
      highlightedSimulationPcbTraceCrossSectionId:
        crossSection.simulation_pcb_trace_cross_section_id,
    }),
  ).toMatchSvgSnapshot(import.meta.path)
}, 300000)
