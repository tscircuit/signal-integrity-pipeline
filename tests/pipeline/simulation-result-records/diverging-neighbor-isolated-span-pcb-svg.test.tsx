import { expect, test } from "bun:test"
import type { SimulationPcbTraceCrossSection } from "circuit-json"
import { convertCircuitJsonToPcbSvg } from "circuit-to-svg"
import "../../fixtures/extend-expect-circuit-snapshot"
import {
  DivergingNeighborBoard,
  solveHighlightBoard,
} from "../../fixtures/highlight-boards"
import { simulationResultCircuitJson } from "../../fixtures/simulation-result-circuit-json"

test("after the neighbour bends away, DATA’s own span highlights DATA alone", async () => {
  const fixture = await solveHighlightBoard({
    tree: <DivergingNeighborBoard />,
  })
  const circuitJson = simulationResultCircuitJson(fixture)
  // DATA runs along y = 0; this span starts at x = -1 mm.
  const [crossSection] = circuitJson.filter(
    (record): record is SimulationPcbTraceCrossSection =>
      record.type === "simulation_pcb_trace_cross_section" &&
      record.start.y === 0 &&
      record.start.x === -1,
  )
  expect(crossSection.conductors).toHaveLength(1)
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
