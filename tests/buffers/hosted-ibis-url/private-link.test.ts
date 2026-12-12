import { test } from "bun:test"
import assert from "node:assert/strict"
import { loadIbisSources } from "../../../src/adapters"
import { loadModelSource } from "../../../src/buffers"
import { renderPackageModel } from "../../fixtures/package-input"

test("reject sensitive hosted keys without repeating them in errors", async () => {
  const model = await renderPackageModel()
  for (const url of [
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
    assert.throws(
      () =>
        loadModelSource({
          model: { ...record, pipelineId: model.simulation_ibis_model_id },
          sources: {},
        }),
      error,
    )
  }
})
