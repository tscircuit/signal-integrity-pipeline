import { expect, test } from "bun:test"
import type { SimulationPcbTraceCrossSection } from "circuit-json"
import { convertCircuitJsonToPcbSvg } from "circuit-to-svg"
import "../../fixtures/extend-expect-circuit-snapshot"
import { routedVisualFixture } from "../../fixtures/routed-visual"
import { simulationResultCircuitJson } from "../../fixtures/simulation-result-circuit-json"

test("the PCB SVG highlights the cross-section's traces and marks its span", async () => {
  const fixture = await routedVisualFixture()
  const circuitJson = simulationResultCircuitJson(fixture)
  const [crossSection] = circuitJson.filter(
    (record): record is SimulationPcbTraceCrossSection =>
      record.type === "simulation_pcb_trace_cross_section",
  )
  expect(
    convertCircuitJsonToPcbSvg(circuitJson, {
      highlightedPcbTraceIds: crossSection.conductors.map(
        (conductor) => conductor.pcb_trace_id,
      ),
      highlightedSimulationPcbTraceCrossSectionId:
        crossSection.simulation_pcb_trace_cross_section_id,
    }),
  ).toMatchSvgSnapshot(import.meta.path)
}, 120000)
