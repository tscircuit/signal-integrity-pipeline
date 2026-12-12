import { spyOn, test } from "bun:test"
import assert from "node:assert/strict"
import { loadIbisSources } from "../../../src/adapters"
import * as remote from "../../../src/adapters/download-ibis"
import { loadModelSource, validateIbisSources } from "../../../src/buffers"
import { rootScope } from "../../../src/kernel"
import { renderPackageModel } from "../../fixtures/package-input"

test("reject archives and sensitive hosted keys without echoing them", async () => {
  using download = spyOn(remote, "downloadIbis").mockRejectedValue(
    new Error("Unexpected download"),
  )
  const model = await renderPackageModel()
  for (const url of [
    "https://www.ti.com/lit/zip/scem216c",
    "https://vendor.example/models.zip?file=chip.ibs",
    "https://vendor.example/chip.ibs?token=secret",
    "HTTPS://vendor.example/chip.ibs?token=secret",
    "http://vendor.example/chip.ibs?token=secret",
    "https://vendor.example/chip.ibs#secret",
    "https://vendor.example/secret\nmodel.ibs",
    "https://vendor.example/secret\0model.ibs",
    "https://user:secret@vendor.example/chip.ibs",
  ]) {
    const record = {
      ...model,
      ibis_model_asset: {
        ...model.ibis_model_asset,
        url,
        project_relative_path: url,
      },
    }
    const error = { code: "file_path", message: /^(?!.*secret).*direct HTTPS/ }
    await assert.rejects(
      loadIbisSources({
        circuitJson: [record],
        baseDir: import.meta.dir,
        allowRemote: true,
      }),
      error,
    )
    const request = { ...record, pipelineId: model.simulation_ibis_model_id }
    assert.throws(() => loadModelSource({ model: request, sources: {} }), error)
    assert.throws(
      () =>
        validateIbisSources({
          models: [request],
          ibisSources: {},
          modeling: { ibisModelAssetSha256: {} },
          scope: rootScope("buffers"),
        }),
      error,
    )
  }
  assert.equal(download.mock.calls.length, 0)
})
