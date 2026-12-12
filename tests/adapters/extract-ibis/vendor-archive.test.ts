import { test } from "bun:test"
import assert from "node:assert/strict"
import { zipSync } from "fflate"
import { extractIbis } from "../../../src/adapters/extract-ibis"

test("read plain bytes and one nested model with or without TI footer padding", async () => {
  const model = Buffer.from("[IBIS Ver] 4.2\n[End]\n")
  const archive = Buffer.from(
    zipSync({ "vendor/chip.IBS": model, "notes.txt": model }),
  )
  assert.deepEqual(await extractIbis(model), model)
  assert.deepEqual(await extractIbis(archive), model)
  assert.deepEqual(
    await extractIbis(Buffer.concat([archive, Buffer.from([255])])),
    model,
  )
  await assert.rejects(
    extractIbis(Buffer.from(zipSync({ "notes.txt": model }))),
    /No .ibs/,
  )
  await assert.rejects(
    extractIbis(Buffer.from(zipSync({ "one.ibs": model, "two.ibs": model }))),
    /Multiple .ibs/,
  )
})
