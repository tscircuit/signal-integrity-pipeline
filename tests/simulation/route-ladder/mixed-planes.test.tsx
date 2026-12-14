import { test } from "bun:test"
import assert from "node:assert/strict"
import { TransmissionLineRlgcSolver } from "../../../src/rlgc"
import type { RouteEndpoint } from "../../../src/simulation/channel-network-assembly"
import { routeLadder } from "../../../src/simulation/route-ladder"
import {
  fixtureExperiment,
  renderRoutedCopper,
} from "../../fixtures/routed-copper"
import { solveCopperExperiment } from "../../fixtures/transmission-line-rlgc"

/** Give each TSX copper point a distinct node within the route. */
function endpoint({ wire, point }: Parameters<RouteEndpoint>[0]): string {
  return `n${wire.wireIndex}_${point.join("_")}`
}

test("independent copies of a TSX pair retain separate finite reference sheets", async () => {
  const { circuitJson, copperScope } = await renderRoutedCopper()
  const fields = new TransmissionLineRlgcSolver({
    ...solveCopperExperiment(fixtureExperiment({ circuitJson, copperScope })),
    artifactPrefix: "test",
  })
  fields.solve()
  const extracted = fields.getOutput().rlgc!

  const sections = extracted.solvedWireSections
  const copy = sections.map((section) => ({
    ...section,
    wires: section.wires.map((w) => ({
      ...w,
      wireIndex: w.wireIndex + 100,
      pcbTraceId: `${w.pcbTraceId}_copy`,
      startPoint: [w.startPoint[0], w.startPoint[1] + 10] as const,
      endPoint: [w.endPoint[0], w.endPoint[1] + 10] as const,
    })),
  }))
  const input = {
    extracted: { ...extracted, solvedWireSections: [...sections, ...copy] },
    endpoint,
    riseSeconds: 300e-12,
  }
  // Same metal, double the foil thickness. Diffusion time quadruples.
  const thin = 20e-9
  const thick = 4 * thin
  const mixed = routeLadder({
    ...input,
    sectionPlaneTimes: [...sections.map(() => thin), ...copy.map(() => thick)],
  })
  assert.deepEqual(new Set(mixed.cellPlaneTimes), new Set([thin, thick]))
  const uniform = routeLadder({ ...input, planeDiffusionSeconds: thin })
  const thickOnly = routeLadder({ ...input, planeDiffusionSeconds: thick })
  for (const [i, tau] of mixed.cellPlaneTimes!.entries()) {
    const prefix = `RARCP${i}sheet0 `
    const line = mixed.lines.find((line) => line.startsWith(prefix))
    assert.ok(line)
    const expected = [uniform, thickOnly].find(
      (_, j) => [thin, thick][j] === tau,
    )!
    assert.ok(expected.lines.includes(line))
  }
  assert.throws(
    () =>
      routeLadder({
        ...input,
        sectionPlaneTimes: [
          ...sections.map(() => thin),
          ...copy.map(() => undefined),
        ],
      }),
    { code: "simulation_capability" },
  )
})
