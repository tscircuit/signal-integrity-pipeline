import { test } from "bun:test"
import assert from "node:assert/strict"
import { Diagnostic } from "../../../src"

test("diagnostics cross JSON without leaking the cause or trusting message prefixes", () => {
  const error = new Diagnostic(
    "simulation",
    "channel_short",
    "file_path: wording is irrelevant",
    {
      subjects: [{ kind: "record", id: "source_port_10" }],
      cause: new Error("private"),
    },
  )
  const record = JSON.parse(JSON.stringify(error))
  assert.equal(record.cause, undefined)
  assert.equal(record.stack, undefined)
  assert.equal(Diagnostic.from(error), error)
  assert.equal(Diagnostic.from(record)?.code, "channel_short")
  for (const value of [
    error.message,
    new Error(error.message),
    { ...record, code: "unknown" },
    { ...record, domain: "unknown" },
    { ...record, subjects: [{ kind: "record" }] },
  ])
    assert.equal(Diagnostic.from(value), undefined)
})
