import { test } from "bun:test"
import assert from "node:assert/strict"
import { spiceSubcircuitName } from "../../src/simulation/netlist/spice-subcircuit-name"
import { spiceWords } from "../../src/simulation/netlist/spice-words"
import { spiceSubcircuitHeader } from "../../src/simulation/spice-header"

test("parses single-line .subckt name and terminal fields", () => {
  assert.equal(spiceSubcircuitName(".subckt U1 a b"), "U1")
  assert.equal(spiceSubcircuitName(".SUBCKT\tU1\ta b\r"), "U1")
  assert.deepEqual(spiceSubcircuitHeader(".subckt U1 a b\nR1 a b 50\n.ends"), [
    "U1",
    "a b",
  ])
  assert.deepEqual(
    spiceSubcircuitHeader(".SUBCKT\tU1\ta   b\r\nR1 a b 50\r\n.ends"),
    ["U1", "a   b"],
  )
})

test("rejects cross-line subcircuit names in spiceSubcircuitName", () => {
  assert.equal(spiceSubcircuitName(".subckt\nFOO a b"), undefined)
  assert.equal(spiceSubcircuitName(".subckt   \r\nFOO a b"), undefined)
  assert.equal(spiceSubcircuitName(".subckt "), undefined)
})

test("does not bleed the following line into terminals when .subckt has none", () => {
  assert.equal(spiceSubcircuitHeader(".subckt EMPTY\nR1 a b 50\n.ends"), null)
  assert.equal(
    spiceSubcircuitHeader(".subckt EMPTY   \r\nR1 a b 50\r\n.ends"),
    null,
  )
  assert.equal(spiceSubcircuitHeader(".subckt EMPTY   "), null)
  assert.equal(spiceSubcircuitHeader(".subckt\nFOO a b\n.ends"), null)
})

test("skips a terminal-less .subckt and returns the first subsequent one with terminals", () => {
  const source =
    ".subckt EMPTY\nR1 a b 50\n.ends\n.subckt WRAPPER p1 p2\nR2 p1 p2 50\n.ends"
  assert.deepEqual(spiceSubcircuitHeader(source), ["WRAPPER", "p1 p2"])
})

test("joins SPICE + continuation lines in spiceSubcircuitHeader", () => {
  assert.deepEqual(
    spiceSubcircuitHeader(".subckt U1 a b\n+ c d\n+ e\nR1 a b 50\n.ends"),
    ["U1", "a b c d e"],
  )
  assert.deepEqual(
    spiceSubcircuitHeader(".subckt U1 a b\r\n  + c d\r\nR1 a b 50\r\n.ends"),
    ["U1", "a b c d"],
  )
  assert.deepEqual(
    spiceSubcircuitHeader(".subckt U1\n+ a b\nR1 a b 50\n.ends"),
    ["U1", "a b"],
  )
  assert.deepEqual(
    spiceSubcircuitHeader(".subckt\n+ U1 a b\nR1 a b 50\n.ends"),
    ["U1", "a b"],
  )
  assert.equal(
    spiceSubcircuitHeader(".subckt EMPTY\n+\nR1 a b 50\n.ends"),
    null,
  )
  assert.deepEqual(spiceSubcircuitHeader(".subckt U1 a\n+\n+ b\n.ends"), [
    "U1",
    "a b",
  ])
})

test("spiceWords splits whitespace-delimited fields and retains empty field for blank input", () => {
  assert.deepEqual(spiceWords("  a\tb  c \n"), ["a", "b", "c"])
  assert.deepEqual(spiceWords(""), [""])
  assert.deepEqual(spiceWords("   \t\r\n  "), [""])
})
