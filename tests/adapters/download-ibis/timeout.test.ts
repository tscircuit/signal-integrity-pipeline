import { spyOn, test } from "bun:test"
import assert from "node:assert/strict"
import { IncomingMessage } from "node:http"
import { Socket } from "node:net"
import { downloadIbis } from "../../../src/adapters/download-ibis"
import * as transport from "../../../src/adapters/request-model"

test("identify the model and deadline when a response stalls after headers", async () => {
  const controller = new AbortController()
  using timeout = spyOn(AbortSignal, "timeout").mockReturnValue(
    controller.signal,
  )
  using request = spyOn(transport, "requestModel").mockImplementation(
    async ({ signal }) => {
      const response = new IncomingMessage(new Socket())
      response._read = () => {
        // Leave the response open until the request is aborted.
      }
      response.statusCode = 200
      response.headers = {}
      response.push(Buffer.from("[IBIS Ver]"))
      signal.addEventListener("abort", () =>
        response.destroy(new Error("aborted")),
      )
      setImmediate(() => controller.abort())
      return response
    },
  )
  await assert.rejects(downloadIbis("https://vendor.example/model.ibs"), {
    code: "ibis_asset",
    message:
      "ibis_asset: https://vendor.example/model.ibs: IBIS download timed out after 30 seconds",
  })
  assert.deepEqual(timeout.mock.calls, [[30_000]])
  assert.equal(request.mock.calls.length, 1)
})
