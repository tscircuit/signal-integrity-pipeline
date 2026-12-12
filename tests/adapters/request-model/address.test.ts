import { spyOn, test } from "bun:test"
import assert from "node:assert/strict"
import { Resolver } from "node:dns/promises"
import * as https from "node:https"
import { requestModel } from "../../../src/adapters/request-model"

test("only connect to a checked public address with the vendor TLS name", async () => {
  using resolve = spyOn(Resolver.prototype, "resolve4")
  using get = spyOn(https, "get").mockImplementation(() => {
    throw new Error("Stopped before connection")
  })
  const url = new URL("https://vendor.example/chip.ibs?version=2")
  const signal = new AbortController().signal
  for (const answers of [
    [],
    ["127.0.0.1"],
    ["10.0.0.1"],
    ["169.254.1.1"],
    ["100.64.1.1"],
  ]) {
    resolve.mockResolvedValueOnce(answers)
    await assert.rejects(
      requestModel({ url, signal }),
      /public IBIS model address/,
    )
  }
  assert.equal(get.mock.calls.length, 0)
  resolve.mockResolvedValueOnce(["1.1.1.1"])
  await assert.rejects(
    requestModel({ url, signal }),
    /Stopped before connection/,
  )
  assert.deepEqual(get.mock.calls[0][0], {
    hostname: "1.1.1.1",
    servername: url.hostname,
    headers: { Host: url.hostname },
    path: "/chip.ibs?version=2",
    agent: false,
    signal,
  })
})
