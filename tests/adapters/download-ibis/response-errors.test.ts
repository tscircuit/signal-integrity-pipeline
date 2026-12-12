import { spyOn, test } from "bun:test"
import assert from "node:assert/strict"
import { IncomingMessage } from "node:http"
import { Socket } from "node:net"
import { downloadIbis } from "../../../src/adapters/download-ibis"
import { MAX_IBIS_BYTES } from "../../../src/adapters/read-limited"
import * as transport from "../../../src/adapters/request-model"

test("reject invalid HTTP responses before reading their body", async () => {
  using request = spyOn(transport, "requestModel")
  for (const [status, headers, message] of [
    [302, {}, /HTTP 302/],
    [404, {}, /HTTP 404/],
    [302, { location: "https://[" }, /Invalid IBIS redirect/],
    [200, { "content-length": String(MAX_IBIS_BYTES + 1) }, /exceeds 16 MiB/],
    [200, { "content-encoding": "gzip" }, /uncompressed/],
  ] as const) {
    const response = new IncomingMessage(new Socket())
    response.statusCode = status
    response.headers = headers
    request.mockResolvedValueOnce(response)
    await assert.rejects(
      downloadIbis("https://vendor.example/chip.ibs"),
      message,
    )
    assert.equal(response.destroyed, true)
  }
})
