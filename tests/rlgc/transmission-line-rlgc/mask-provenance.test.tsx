import { expect, test } from "bun:test"
import { TransmissionLineRlgcSolver } from "../../../src/rlgc"
import { renderTransmissionLineExperiment } from "../../fixtures/transmission-line-rlgc"

test("the RLGC artifact identifies the resolved mask as stackup data", async () => {
  const experiment = await renderTransmissionLineExperiment()
  const solver = new TransmissionLineRlgcSolver(experiment)
  solver.solve()
  const [artifact] = solver.getArtifacts()
  const published = JSON.parse(artifact.body)
  expect(published.materials.maskThicknessMm).toBe(
    experiment.materials.maskThicknessMm,
  )
  expect(published.maskThicknessSource).toBe("stackup")
})
