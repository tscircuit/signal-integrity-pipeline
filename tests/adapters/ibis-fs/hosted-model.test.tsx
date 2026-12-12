import { spyOn, test } from "bun:test"
import assert from "node:assert/strict"
import { simulation } from "@tscircuit/core"
import { loadIbisSources } from "../../../src/adapters"
import * as remote from "../../../src/adapters/download-ibis"
import { loadModelSource } from "../../../src/buffers"
import { renderSignals } from "../../fixtures/signal-render"

test("hosted models require opt-in and share supplied bytes by URL", async () => {
  const ibisModelUrl = "https://www.ti.com/lit/zip/scem216c"
  const circuitJson = await renderSignals({
    tree: (
      <board routingDisabled>
        {["TX", "RX"].map((name, index) => (
          <chip
            key={name}
            name={name}
            pcbX={index * 8}
            footprint="soic4"
            pinLabels={{ pin1: "DQ" }}
          />
        ))}
        {["TX", "RX"].map((name) => (
          <simulation.ibismodel
            key={name}
            componentRef={`.${name}`}
            ibisModelUrl={ibisModelUrl}
            ibisComponentName="CHIP"
            ibisPinNameToPortLabel={{ "1": "DQ" }}
          />
        ))}
      </board>
    ),
  })
  const input = { circuitJson, baseDir: import.meta.dir }
  const bytes = Buffer.from("[IBIS Ver] 4.2\n[End]\n")
  using download = spyOn(remote, "downloadIbis").mockResolvedValue(bytes)
  await assert.rejects(loadIbisSources(input), /file_path/)
  assert.equal(download.mock.calls.length, 0)
  const sources = await loadIbisSources({ ...input, allowRemote: true })
  assert.deepEqual(download.mock.calls, [[ibisModelUrl]])
  assert.deepEqual(Object.keys(sources), [ibisModelUrl])
  const models = circuitJson.filter((r) => r.type === "simulation_ibis_model")
  assert.equal(models.length, 2)
  for (const model of models) {
    const source = loadModelSource({
      model: { ...model, pipelineId: model.simulation_ibis_model_id },
      sources,
    })
    assert.deepEqual(source.bytes, bytes)
    assert.equal(source.evidence.ibisModelAsset.url, ibisModelUrl)
  }
})
