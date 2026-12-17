import { expect, test } from "bun:test"
import { convertCircuitJsonToSimulationEyeDiagramSvg } from "circuit-to-svg"
import { eyeDiagramFixture } from "../../fixtures/eye-diagram-board"
import "../../fixtures/extend-expect-circuit-snapshot"
import { simulationResultCircuitJson } from "../../fixtures/simulation-result-circuit-json"

test("circuit-to-svg folds the DATA receiver waveform the pipeline writes into the board's eye diagram", async () => {
  const fixture = await eyeDiagramFixture()
  const circuitJson = simulationResultCircuitJson(fixture)
  expect(
    convertCircuitJsonToSimulationEyeDiagramSvg(circuitJson),
  ).toMatchSvgSnapshot(import.meta.path)
}, 120000)
