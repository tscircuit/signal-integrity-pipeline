import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import type { AnyCircuitElement } from "circuit-json"
import { ConnectivityMap } from "circuit-json-to-connectivity-map"
import { disagreeingReferenceMessage } from "../../../src/pipeline/disagreeing-reference-message"

/** Controller and DRAM supply pins joined by a trace, with no named net. */
const circuit: AnyCircuitElement[] = [
  {
    type: "source_component",
    source_component_id: "source_component_tx",
    name: "TX",
    ftype: "simple_chip",
  },
  {
    type: "source_component",
    source_component_id: "source_component_rx",
    name: "RX",
    ftype: "simple_chip",
  },
  {
    type: "source_port",
    source_port_id: "source_port_tx_vcc",
    source_component_id: "source_component_tx",
    name: "VCC",
  },
  {
    type: "source_port",
    source_port_id: "source_port_rx_vcc",
    source_component_id: "source_component_rx",
    name: "VCC",
  },
]

test("a disagreeing rail with no named net is named by a port on it", () => {
  const message = disagreeingReferenceMessage({
    db: cju(circuit),
    connectivity: new ConnectivityMap({
      connectivity_net_vcc: ["source_port_tx_vcc", "source_port_rx_vcc"],
    }),
    first: { port: "source_port_tx_vcc", voltage: 1.35 },
    second: { port: "source_port_rx_vcc", voltage: 1.425 },
    corner: "minimum",
  })
  assert.equal(
    message,
    "Net .TX > .VCC: .TX needs 1.35 V and .RX needs 1.425 V at the minimum IBIS corner; add a <voltagesource> to set it.",
  )
})
