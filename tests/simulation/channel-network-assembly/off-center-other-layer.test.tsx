import { test } from "bun:test"
import assert from "node:assert/strict"
import {
  createShiftedSinglePipeline,
  renderShiftedSingleCircuit,
} from "../../fixtures/shifted-single-route"

test("an overlapping off-center trace on a different layer without a via stays rejected as unrouted", async () => {
  const circuitJson = await renderShiftedSingleCircuit({
    offsetMm: 0.05,
    layer: "bottom",
  })
  const root = createShiftedSinglePipeline(circuitJson)
  assert.throws(() => root.solveUntilStage("ChannelTransientAnalysisSolver"), {
    code: "channel_net",
    message: /is not routed between/,
  })
})
