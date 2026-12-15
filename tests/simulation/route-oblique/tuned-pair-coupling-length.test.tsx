import { expect, test } from "bun:test"
import { routeOblique } from "../../../src/simulation"
import { routeTunedPair } from "../../fixtures/tuned-pair"
import {
  expectTunedPairCouplingSnapshot,
  tunedPairCoupling,
} from "../../fixtures/tuned-pair-coupling"

test(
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
    const active = oblique.records.filter(
      (record) => (record.lengthMm ?? 0) > 0,
    )
    expect(oblique.solves).toBeLessThanOrEqual(2 * 4 * active.length)
    expect(oblique.lines.length).toBe(active.length)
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
