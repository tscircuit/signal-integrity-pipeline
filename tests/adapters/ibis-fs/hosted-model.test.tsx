import { spyOn, test } from "bun:test"
import assert from "node:assert/strict"
import { loadIbisSources } from "../../../src/adapters"
import * as remote from "../../../src/adapters/download-ibis"
import { loadModelSource } from "../../../src/buffers"
import { renderSignals } from "../../fixtures/signal-render"
import Single from "../../fixtures/unit-single-ended"

test("hosted models require opt-in and share supplied bytes by URL", async () => {
  const circuit = await renderSignals({ tree: <Single /> })
  const models = circuit.filter(
    (record) => record.type === "simulation_ibis_model",
  )
  assert.equal(models.length, 2)
  // The pinned fixture renderer only accepts local paths. Match the CLI renderer's
  // hosted asset fields while retaining both TSX-generated model declarations.
  const url = "https://vendor.example/chip.IBS"
  const circuitJson = models.map((model) => ({
    ...model,
    ibis_model_asset: {
      ...model.ibis_model_asset,
      project_relative_path: url,
      url,
    },
  }))
  const input = { circuitJson, baseDir: import.meta.dir }
  const bytes = Buffer.from("[IBIS Ver] 4.2\n[End]\n")
  using download = spyOn(remote, "downloadIbis").mockResolvedValue(bytes)
  await assert.rejects(loadIbisSources(input), /allowRemote: true/)
  assert.equal(download.mock.calls.length, 0)
  const sources = await loadIbisSources({ ...input, allowRemote: true })
  assert.deepEqual(download.mock.calls, [[url]])
  for (const model of circuitJson) {
    const source = loadModelSource({
      model: { ...model, pipelineId: model.simulation_ibis_model_id },
      sources,
    })
    assert.deepEqual(source.bytes, bytes)
    assert.equal(source.evidence.ibisModelAsset.url, url)
  }
  const many = Array.from({ length: 9 }, (_, index) => {
    const path = `https://vendor.example/${index}.ibs`
    return {
      ...models[0],
      ibis_model_asset: {
        ...models[0].ibis_model_asset,
        project_relative_path: path,
        url: path,
      },
    }
  })
  await assert.rejects(
    loadIbisSources({ ...input, circuitJson: many, allowRemote: true }),
    /At most 8/,
  )
  assert.equal(download.mock.calls.length, 1)
})
