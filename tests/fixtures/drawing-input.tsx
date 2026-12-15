import { readFile } from "node:fs/promises"
import { syntheticPhysics } from "../../examples/synthetic-physics"
import type { Board } from "../../src/model"
import { renderCoreSignals } from "../support/core-render"
import { routedVisualFixture } from "./routed-visual"
import { VendorDifferential } from "./vendor-differential"

/** Load the synthetic two-trace input or the optional local differential model. */
export async function drawingInput(
  name: "two-trace" | "level1-differential",
): Promise<Board> {
  if (name === "two-trace")
    return (await routedVisualFixture()).root.inputProblem
  const modelDirectory = process.env.IBIS_MODEL_DIR
  return {
    ...syntheticPhysics,
    circuitJson: await renderCoreSignals(<VendorDifferential />),
    ibisSources: {
      "models/sn65hvd72.ibs": await readFile(
        `${modelDirectory}/sn65hvd72.ibs`,
        "utf8",
      ),
    },
  }
}
