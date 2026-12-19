import { expect, test } from "bun:test"
import type { SimulationPcbTraceCrossSection } from "circuit-json"
import { convertCircuitJsonToSimulationPcbTraceCrossSectionSvg } from "circuit-to-svg"
import "../../fixtures/extend-expect-circuit-snapshot"
import { routedVisualFixture } from "../../fixtures/routed-visual"
import { simulationResultCircuitJson } from "../../fixtures/simulation-result-circuit-json"

test("circuit-to-svg draws the DATA trace cross-section the pipeline writes", async () => {
  const fixture = await routedVisualFixture()
  const circuitJson = simulationResultCircuitJson(fixture)
  const [crossSection] = circuitJson.filter(
    (record): record is SimulationPcbTraceCrossSection =>
      record.type === "simulation_pcb_trace_cross_section",
  )
  expect(
    convertCircuitJsonToSimulationPcbTraceCrossSectionSvg(circuitJson, {
      simulationPcbTraceCrossSectionId:
        crossSection.simulation_pcb_trace_cross_section_id,
    }),
  ).toMatchSvgSnapshot(import.meta.path)
}, 120000)
