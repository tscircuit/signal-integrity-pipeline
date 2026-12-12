import { spyOn, test } from "bun:test"
import assert from "node:assert/strict"
import { Resolver } from "node:dns/promises"
import { requestModel } from "../../../src/adapters/request-model"

test("the download deadline cancels in-flight DNS resolution", async () => {
  const controller = new AbortController()
  const pending = Promise.withResolvers<string[]>()
  using resolve = spyOn(Resolver.prototype, "resolve4").mockReturnValue(
    pending.promise,
  )
  using cancel = spyOn(Resolver.prototype, "cancel").mockImplementation(() =>
    pending.reject(new Error("DNS cancelled")),
  )
  const input = {
    url: new URL("https://vendor.example/chip.ibs"),
    signal: controller.signal,
  }
  const request = requestModel(input)
  controller.abort()
  assert.equal(cancel.mock.calls.length, 1)
  await assert.rejects(request, /DNS cancelled/)
  await assert.rejects(requestModel(input), { name: "AbortError" })
  assert.equal(resolve.mock.calls.length, 1)
})
