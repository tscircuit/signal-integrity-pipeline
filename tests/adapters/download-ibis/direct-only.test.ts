import { spyOn, test } from "bun:test"
import assert from "node:assert/strict"
import { downloadIbis } from "../../../src/adapters/download-ibis"
import * as transport from "../../../src/adapters/request-model"

test("reject vendor archives before downloading them", async () => {
  using request = spyOn(transport, "requestModel").mockRejectedValue(
    new Error("Unexpected request"),
  )
  for (const url of [
    "https://www.ti.com/lit/zip/scem216c",
    "https://vendor.example/models.zip?file=chip.ibs",
  ]) {
    await assert.rejects(downloadIbis(url), /direct .ibs URL/)
  }
  assert.equal(request.mock.calls.length, 0)
})
