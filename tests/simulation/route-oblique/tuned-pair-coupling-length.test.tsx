import { expect, test } from "bun:test"
import { routeOblique } from "../../../src/simulation"
import { routeTunedPair } from "../../fixtures/tuned-pair"
import {
  expectTunedPairCouplingSnapshot,
  tunedPairCoupling,
} from "../../fixtures/tuned-pair-coupling"

// A length-tuned pair draws each bend as many short wires. Every wire of one leg
// meets several wires of the other leg within the search gap, and each encounter
// was charged the full wire length, so the arcs were charged many times over.
test.failing(
  "charges a tuned pair no more P-N coupling than a fully parallel pair of the same length",
  async () => {
    const { circuit, geometry, extracted, ladder, scope, materials } =
      await routeTunedPair()
    const oblique = routeOblique({
      geometry,
      extracted,
      ladder,
      scope,
      materials,
    })
    const coupling = tunedPairCoupling({
      copper: geometry,
      rlgc: extracted,
      scope,
      oblique,
    })
    expectTunedPairCouplingSnapshot({
      circuit,
      copper: geometry,
      coupling,
      testPath: import.meta.path,
    })
    expect(coupling.overchargedWireIndices).toEqual([])
    expect(
      coupling.obliqueCapacitanceF + coupling.sectionCapacitanceF,
    ).toBeLessThanOrEqual(coupling.parallelBoundF)
  },
  { timeout: 60_000 },
)
