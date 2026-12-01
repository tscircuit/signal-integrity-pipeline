import { test } from "bun:test"
import assert from "node:assert/strict"
import { branchSaves } from "../../src/simulation"

test("IBIS branch dependencies survive receiver-only saves through hierarchy", () => {
  const source =
    ".subckt TOP a\nVREF a b 0\nXBUF b BUF\n.ends\n.subckt BUF a\nVSENSE a b 0\n.ends"
  assert.deepEqual(
    branchSaves({
      source,
      instance: "XIBIS0",
      wrapper: "TOP",
    }),
    ["i(v.xibis0.vref)", "i(v.xibis0.xbuf.vsense)"],
  )
})

test("branchSaves respects .ends boundaries, continuations, inline comments, and X parameters", () => {
  const source = [
    ".subckt TOP a b",
    "VREF a mid 0 ; zero-volt current sensor",
    "XBUF mid",
    "+ b BUF r=50 ; parameterized child stage",
    ".ends TOP",
    "VDD vdd 0 3.3",
    "XIBIS0 in out TOP",
    ".subckt BUF x y r=100",
    "VSENSE x z 0",
    "R1 z y {r}",
    ".ends BUF",
  ].join("\n")
  assert.deepEqual(
    branchSaves({
      source,
      instance: "XIBIS0",
      wrapper: "TOP",
    }),
    ["i(v.xibis0.vref)", "i(v.xibis0.xbuf.vsense)"],
  )
})
