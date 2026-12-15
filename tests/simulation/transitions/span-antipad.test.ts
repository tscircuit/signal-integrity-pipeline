import { test } from "bun:test"
import assert from "node:assert/strict"
import type { PlaneAntipad } from "../../../src/simulation/transitions/plane-antipad"
import { spanAntipad } from "../../../src/simulation/transitions/span-antipad"

test("weights different plane openings within each barrel span", () => {
  const planes: PlaneAntipad[] = [
    { layer: "inner4", heightMm: 0.1, antipadMm: 0.6 },
    { layer: "inner3", heightMm: 0.5, antipadMm: 0.3 },
    { layer: "inner1", heightMm: 0.9, antipadMm: 0.5 },
  ]
  const diameterMm = 0.14
  const clearance = {
    planes,
    diameterMm,
    viaId: "pcb_via_0",
    span: "barrel",
  } as const
  const activeMm = spanAntipad({ ...clearance, lowMm: 0, highMm: 0.8 })
  const stubMm = spanAntipad({ ...clearance, lowMm: 0.8, highMm: 1 })
  const missing = {
    ...clearance,
    lowMm: 0.6,
    highMm: 0.8,
    span: "topStub",
  } as const
  for (const explicitMm of [undefined, NaN, Infinity, -1, diameterMm]) {
    assert.throws(
      () => spanAntipad({ ...missing, explicitMm }),
      /pcb_via_0.*topStub/,
    )
  }
  assert.throws(
    () => spanAntipad({ ...clearance, lowMm: 0, highMm: 0.8, explicitMm: 0.4 }),
    /measured circular/,
  )

  // The active span contains two apertures with a boundary at z = 0.3 mm.
  const activeWeight = 0.8 / Math.log(activeMm / diameterMm)
  const expectedWeight =
    0.3 / Math.log(0.6 / diameterMm) + 0.5 / Math.log(0.3 / diameterMm)
  assert.ok(Math.abs(activeWeight - expectedWeight) < 1e-12)
  assert.equal(stubMm, 0.5)
  assert.equal(spanAntipad({ ...missing, explicitMm: 0.4 }), 0.4)
})
