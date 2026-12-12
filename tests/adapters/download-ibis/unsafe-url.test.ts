import { test } from "bun:test"
import assert from "node:assert/strict"
import { downloadIbis } from "../../../src/adapters/download-ibis"

test("block unsafe destinations before opening a connection", async () => {
  for (const url of [
    "http://example.com",
    "https://user@example.com",
    "https://127.0.0.1",
    "https://[::1]",
    "https://example.com:8443",
    "file:///model.ibs",
  ]) {
    await assert.rejects(downloadIbis(url), /public HTTPS/)
  }
})
