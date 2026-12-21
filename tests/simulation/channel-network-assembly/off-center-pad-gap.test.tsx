import { test } from "bun:test"
import assert from "node:assert/strict"
import {
  createShiftedSinglePipeline,
  renderShiftedSingleCircuit,
} from "../../fixtures/shifted-single-route"

test("a lateral shift leaving a real copper gap stays rejected as unrouted", async () => {
  const circuitJson = await renderShiftedSingleCircuit({ offsetMm: 0.3 })
  const root = createShiftedSinglePipeline(circuitJson)
  assert.throws(() => root.solveUntilStage("ChannelTransientAnalysisSolver"), {
    code: "channel_net",
    message: /is not routed between/,
  })
})
