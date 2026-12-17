import { syntheticPhysics } from "../../examples/synthetic-physics"
import { createNativeSolver } from "../../src/adapters"
import {
  type RoutedChannelSimulationView,
  RoutedPipelineSolver,
} from "../../src/pipeline"
import { withIbisCorner } from "../../src/pipeline/with-ibis-corner"
import { renderCoreSignals } from "../support/core-render"
import { DdrStrobe } from "./ddr-strobe"
import { loadVendorModel, vendorAvailable, vendorModels } from "./vendor-models"

export const skipDdrStrobe =
  process.env.SI_NATIVE_TESTS !== "1" ||
  !Bun.which("ngspice") ||
  !vendorAvailable(vendorModels.am335x.file) ||
  !vendorAvailable(vendorModels.ddr3.file)

/** Run one 800 Mbps strobe with the matching vendor model and corner. */
export async function solveDdrStrobe({
  slowStrobe,
  lengthMm,
  seed,
  lanes,
  corner,
}: {
  slowStrobe: boolean
  lengthMm?: number
  seed?: number
  lanes?: 1 | 2 | 8
  corner?: "minimum" | "typical" | "maximum"
}): Promise<RoutedChannelSimulationView> {
  const circuitJson = await renderCoreSignals(
    <DdrStrobe
      lanes={lanes}
      seed={seed}
      slowStrobe={slowStrobe}
      lengthMm={lengthMm}
    />,
  )
  let ibisCorner: "typical" | "minimum" | "maximum" = "typical"
  if (slowStrobe) ibisCorner = "minimum"
  if (corner) ibisCorner = corner
  const ibisSources = {
    "models/sprm552c.ibs": await loadVendorModel(vendorModels.am335x),
    "models/W631GG6MB-12.ibs": await loadVendorModel(vendorModels.ddr3),
  }
  const solver = new RoutedPipelineSolver({
    input: {
      ...syntheticPhysics,
      circuitJson: withIbisCorner({ circuitJson, ibisCorner }),
      ibisSources,
      accuracy: "standard",
      nearbyGapMm: 1,
    },
    context: { runSolver: createNativeSolver(), progress: () => undefined },
  })
  await solver.solveAsync()
  const [channel] = solver.getOutput().channelSimulations
  return channel
}
