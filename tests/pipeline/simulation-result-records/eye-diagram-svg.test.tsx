import { expect, test } from "bun:test"
import { convertCircuitJsonToSimulationEyeDiagramSvg } from "circuit-to-svg"
import { eyeDiagramFixture } from "../../fixtures/eye-diagram-board"
import "../../fixtures/extend-expect-circuit-snapshot"
import { simulationResultCircuitJson } from "../../fixtures/simulation-result-circuit-json"
import { vendorAvailable, vendorModels } from "../../fixtures/vendor-models"

test.skipIf(
  process.env.SI_NATIVE_TESTS !== "1" ||
    !Bun.which("ngspice") ||
    !vendorAvailable(vendorModels.am335x.file) ||
    !vendorAvailable(vendorModels.ddr3.file),
)(
  "circuit-to-svg folds 128 ngspice bits of the DDR3 coupon's DATA receiver into the board's eye diagram",
  async () => {
    const fixture = await eyeDiagramFixture()
    expect(
      convertCircuitJsonToSimulationEyeDiagramSvg(
        simulationResultCircuitJson(fixture),
      ),
    ).toMatchSvgSnapshot(import.meta.path)
  },
  360_000,
)
