import { spyOn, test } from "bun:test"
import assert from "node:assert/strict"
import { IncomingMessage } from "node:http"
import { Socket } from "node:net"
import { downloadIbis } from "../../../src/adapters/download-ibis"
import * as transport from "../../../src/adapters/request-model"

test("reject a missing HTTP status before following a redirect", async () => {
  const response = new IncomingMessage(new Socket())
  Object.defineProperty(response, "statusCode", { value: undefined })
  response.headers = { location: "/other.ibs" }
  using request = spyOn(transport, "requestModel").mockResolvedValue(response)
  await assert.rejects(
    downloadIbis("https://vendor.example/chip.ibs"),
    /missing HTTP status code/,
  )
  assert.equal(request.mock.calls.length, 1)
  assert.equal(response.destroyed, true)
})
