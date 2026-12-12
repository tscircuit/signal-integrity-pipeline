import { test } from "bun:test"
import assert from "node:assert/strict"
import { ChannelNetworkAssemblySolver } from "../../../src/simulation"
import { routedVisualFixture } from "../../fixtures/routed-visual"

test("direct assembly records the current tolerance override it sends to ngspice", async () => {
  const { root } = await routedVisualFixture()
  const [experiment] = root.experimentsAfter("ChannelNetlistSolver")
  const solver = new ChannelNetworkAssemblySolver({
    ...experiment,
    timing: { ...experiment.timing, currentToleranceA: 2e-11 },
  })
  solver.solve()
  const { deck } = solver.getOutput()
  assert.ok(deck)
  assert.ok(deck.deck.includes(" abstol=2e-11 "))
  assert.match(JSON.stringify(deck.evidence.options), /"abstol":2e-11/)
})
