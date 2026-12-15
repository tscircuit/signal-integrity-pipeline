import { syntheticPhysics } from "../../examples/synthetic-physics"
import { CopperGeometryExtractionSolver } from "../../src/board"
import type { Experiment } from "../../src/model"
import { fixtureExperiment, renderRoutedCopper } from "./routed-copper"

/** Solve copper geometry from a rendered fixture. */
export function solveCopperExperiment(experiment: Experiment): Experiment {
  const solver = new CopperGeometryExtractionSolver(experiment)
  solver.solve()
  return solver.getOutput()
}

/** A core-rendered pair and its declared material overrides. */
export async function renderTransmissionLineExperiment(): Promise<Experiment> {
  return {
    ...solveCopperExperiment(fixtureExperiment(await renderRoutedCopper())),
    materials: {
      ...syntheticPhysics.materials,
      maskThicknessMm: 0.02,
      maskRelativePermittivity: 3.3,
      maskLossTangent: 0.025,
      laminateLossTangent: 0.02,
    },
  }
}
