import { test } from "bun:test"
import assert from "node:assert/strict"
import { loadInput } from "../../../site/channel-inspector/input"
import { Diagnostic } from "../../../src"
import { listChannelSimulations } from "../../../src/pipeline/channel-simulation-declarations"
import { DaisyChainFixture } from "../../fixtures/daisy-chain-fixture"
import { renderSignals } from "../../fixtures/signal-render"

test("a private Workbench radius requires an explicit migration", async () => {
  const circuit = await renderSignals({
    tree: (
      <DaisyChainFixture routeFinalLeg nearbyCopperInclusionDistance="1mm" />
    ),
  })
  const [simulation] = listChannelSimulations(circuit)
  const legacy = circuit.map((record) => {
    if (record.type === "simulation_pcb_transient_channel_simulation")
      return { ...record, workbench_scope_distance_mm: 4 }
    return record
  })
  await assert.rejects(
    loadInput({
      source: new File([JSON.stringify(legacy)], "legacy.circuit.json"),
      signal: new AbortController().signal,
      onStatus: () => {},
    }),
    { code: "simulation_scope" },
  )
  assert.throws(
    () => listChannelSimulations(legacy),
    (error) => {
      const issue = Diagnostic.from(error)
      assert.equal(issue?.code, "simulation_scope")
      assert.deepEqual(issue?.subjects, [
        {
          kind: "record",
          id: simulation.simulation_pcb_transient_channel_simulation_id,
        },
      ])
      return true
    },
  )
})
