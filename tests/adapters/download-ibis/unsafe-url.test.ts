import { test } from "bun:test"
import assert from "node:assert/strict"
import { downloadIbis } from "../../../src/adapters/download-ibis"

test("block unsafe destinations before opening a connection", async () => {
  for (const url of [
    "http://example.com/model.ibs",
    "https://user@example.com/model.ibs",
    "https://127.0.0.1/model.ibs",
    "https://[::1]/model.ibs",
    "https://example.com:8443/model.ibs",
    "file:///model.ibs",
  ]) {
    await assert.rejects(downloadIbis(url), /public HTTPS/)
  }
})
