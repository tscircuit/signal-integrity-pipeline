import { test } from "bun:test"
import assert from "node:assert/strict"
import { quietDriverIbis } from "../../fixtures/routed-visual-fixture"
import { assembledDaisyChainProbes } from "../../support/assembled-daisy-chain-probes"

test("probeAtReceiverDie keeps a quiet signal's near-end waveform at its driver pin", async () => {
  const [pinFar, pinNear] = await assembledDaisyChainProbes({
    probeAtReceiverDie: false,
    ibis: quietDriverIbis,
    pattern: "0",
  })
  const [dieFar, dieNear] = await assembledDaisyChainProbes({
    probeAtReceiverDie: true,
    ibis: quietDriverIbis,
    pattern: "0",
  })
  assert.equal(pinNear.name, "DATA_1")
  assert.deepEqual(dieNear, pinNear)
  assert.equal(dieFar.name, pinFar.name)
  assert.notEqual(dieFar.signalNode, pinFar.signalNode)
})
