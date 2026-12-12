import { test } from "bun:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { openStub } from "../../../src/simulation/transitions/open-stub"

test.skipIf(!Bun.which("ngspice"))(
  "open stub first notch tracks an ideal quarter wave within one percent",
  () => {
    const inductance = 1e-9
    const capacitance = 1e-12
    const ideal = 1 / (4 * Math.sqrt(inductance * capacitance))
    const deck = [
      "Open stub",
      "Itest 0 in DC 0 AC 1",
      "Rbias in 0 1e9",
      ...openStub({
        tag: "stub",
        tap: "in",
        resistance: 0.005,
        inductance,
        capacitance,
      }),
      ".control",
      `ac lin 401 ${ideal * 0.9} ${ideal * 1.1}`,
      "print vm(in)",
      "quit",
      ".endc",
      ".end",
    ].join("\n")
    const output = execFileSync("ngspice", ["-b"], {
      input: `${deck}\n`,
      encoding: "utf8",
    })
    const rows = output
      .split("\n")
      .map((l) => l.trim().split(/\s+/).map(Number))
      .filter((fields) => fields.length === 3 && fields.every(Number.isFinite))
    assert.equal(rows.length, 401)
    const [, frequency] = rows.reduce((a, b) => (a[2] < b[2] ? a : b))
    assert.ok(Math.abs(frequency / ideal - 1) < 0.01)
  },
)
