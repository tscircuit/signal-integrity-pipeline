import { CopperGeometryExtractionSolver } from "../../src/board"
import type { Experiment } from "../../src/model"
import { fixtureExperiment, renderRoutedCopper } from "./routed-copper"

/** Solve copper geometry from a rendered fixture. */
export function solveCopperExperiment(experiment: Experiment): Experiment {
  const solver = new CopperGeometryExtractionSolver(experiment)
  solver.solve()
  return solver.getOutput()
}

/** A core-rendered pair with the fixture's material profile. */
export async function renderTransmissionLineExperiment(): Promise<Experiment> {
  return solveCopperExperiment(fixtureExperiment(await renderRoutedCopper()))
}
