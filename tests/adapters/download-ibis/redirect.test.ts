import { spyOn, test } from "bun:test"
import assert from "node:assert/strict"
import { IncomingMessage } from "node:http"
import { Socket } from "node:net"
import { downloadIbis } from "../../../src/adapters/download-ibis"
import * as transport from "../../../src/adapters/request-model"

test("follow vendor redirects through the checked transport and bound the chain", async () => {
  const source = "https://vendor.example/chip"
  const bytes = Buffer.from("[IBIS Ver] 4.2\n[End]\n")
  using request = spyOn(transport, "requestModel").mockImplementation(
    async ({ url }) => {
      const response = new IncomingMessage(new Socket())
      response.headers = {}
      if (url.pathname === "/chip.ibs") {
        response.statusCode = 200
        response.push(bytes)
        response.push(null)
        return response
      }
      response.statusCode = 302
      response.headers.location =
        url.pathname === "/loop" ? "/loop" : "/chip.ibs"
      return response
    },
  )
  assert.deepEqual(await downloadIbis(source), bytes)
  assert.deepEqual(
    request.mock.calls.map(([{ url }]) => url.href),
    [source, source + ".ibs"],
  )
  await assert.rejects(
    downloadIbis("https://vendor.example/loop"),
    /Too many IBIS redirects/,
  )
})
