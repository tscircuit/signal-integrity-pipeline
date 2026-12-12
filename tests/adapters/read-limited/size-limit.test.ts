import { test } from "bun:test"
import assert from "node:assert/strict"
import { Readable } from "node:stream"
import { MAX_IBIS_BYTES, readLimited } from "../../../src/adapters/read-limited"

test("bound a streamed model even without a content length", async () => {
  const stream = Readable.from([Buffer.alloc(MAX_IBIS_BYTES), Buffer.from("x")])
  await assert.rejects(readLimited(stream), /exceeds 16 MiB/)
})
