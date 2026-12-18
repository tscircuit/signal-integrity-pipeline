import { test } from "bun:test"
import assert from "node:assert/strict"
import {
  quietDriverIbis,
  routedVisualIbis,
} from "../../fixtures/routed-visual-fixture"
import { assembledDaisyChainProbes } from "../../support/assembled-daisy-chain-probes"

test("probeAtReceiverDie records the receiver at its die under the pin probe's name", async () => {
  const pin = await assembledDaisyChainProbes({
    probeAtReceiverDie: false,
    ibis: quietDriverIbis,
  })
  const die = await assembledDaisyChainProbes({
    probeAtReceiverDie: true,
    ibis: quietDriverIbis,
  })
  assert.equal(pin[0].name, "DATA_0")
  assert.deepEqual(
    die.map((probe) => probe.name),
    pin.map((probe) => probe.name),
  )
  assert.equal(die[0].simulationVoltageProbeId, pin[0].simulationVoltageProbeId)
  assert.notEqual(die[0].signalNode, pin[0].signalNode)
  assert.notEqual(die[0].referenceNode, pin[0].referenceNode)
  const unpackaged = await assembledDaisyChainProbes({
    probeAtReceiverDie: true,
    ibis: routedVisualIbis,
  })
  const unpackagedPin = await assembledDaisyChainProbes({
    probeAtReceiverDie: false,
    ibis: routedVisualIbis,
  })
  assert.equal(
    unpackaged[0].signalNode,
    unpackagedPin[0].signalNode,
    "without package values the die and the pin are the same node",
  )
})
