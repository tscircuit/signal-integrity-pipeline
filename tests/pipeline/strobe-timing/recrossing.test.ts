import { test } from "bun:test"
import assert from "node:assert/strict"
import { strobeTiming } from "../../../src/pipeline/strobe-timing"
import { strobeInput } from "../../fixtures/strobe-input"

test.each([
  ["an absent clock edge", [0, 0, 0, 0, 0, 0, 0, 0, 0]],
  [
    "a 2 mV clock swing",
    [0.999, 0.999, 0.999, 0.999, 1.001, 1.001, 1.001, 1.001, 1.001],
  ],
  ["a ringing clock", [0, 0, 0, 0, 2, 0, 2, 2, 2]],
  ["a falling edge in a rising interval", [2, 2, 2, 2, 0, 0, 0, 0, 0]],
])(
  "%s makes the crossing ambiguous and withholds the before time",
  async (_, clock) => {
    const input = await strobeInput()
    const invalid = strobeTiming({ ...input, clock })
    assert.equal(invalid?.ambiguousEdges, 1)
    assert.equal(invalid?.minimumBeforeSeconds, undefined)
  },
)
