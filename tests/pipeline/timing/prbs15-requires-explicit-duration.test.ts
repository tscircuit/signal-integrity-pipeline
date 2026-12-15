import { test } from "bun:test"
import assert from "node:assert/strict"
import { defaultDurationSeconds } from "../../../src/pipeline/timing"
import { driverReceiverChannels } from "../../fixtures/driver-receiver-channel"

test("PRBS15 requires an explicit duration", async () => {
  const channels = await driverReceiverChannels([
    { pattern: "prbs15", bitRateBps: 2 },
  ])
  assert.throws(() => defaultDurationSeconds(channels), {
    code: "simulation_duration",
  })
})
