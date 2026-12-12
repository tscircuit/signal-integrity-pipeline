import { test } from "bun:test"
import assert from "node:assert/strict"
import { zipSync } from "fflate"
import { extractIbis } from "../../../src/adapters/extract-ibis"
import { MAX_IBIS_BYTES } from "../../../src/adapters/read-limited"

test("reject a compressed model over the decoded limit", async () => {
  const archive = zipSync({ "large.ibs": Buffer.alloc(MAX_IBIS_BYTES + 1) })
  await assert.rejects(extractIbis(Buffer.from(archive)), /exceeds 16 MiB/)
})
