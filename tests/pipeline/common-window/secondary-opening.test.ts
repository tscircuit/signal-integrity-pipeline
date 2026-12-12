import { test } from "bun:test"
import assert from "node:assert/strict"
import { commonWindow } from "../../../src/pipeline/common-window"

test("disjoint widest openings can share a smaller fixed sample delay", () => {
  const early = { startSeconds: 1, endSeconds: 4 }
  const late = { startSeconds: 7, endSeconds: 10 }
  const shared = { startSeconds: 5, endSeconds: 6 }
  const a = {
    completeBits: 6,
    ...early,
    widthSeconds: 3,
    intervals: [early, shared],
  }
  const b = {
    completeBits: 6,
    ...late,
    widthSeconds: 3,
    intervals: [shared, late],
  }
  const c = {
    completeBits: 6,
    startSeconds: 5.5,
    endSeconds: 8,
    widthSeconds: 2.5,
    intervals: [{ startSeconds: 5.5, endSeconds: 8 }],
  }
  assert.deepEqual(commonWindow([a, b, c]), {
    completeBits: 6,
    startSeconds: 5.5,
    endSeconds: 6,
    widthSeconds: 0.5,
    intervals: [{ startSeconds: 5.5, endSeconds: 6 }],
  })
  assert.equal(commonWindow([a, { ...b, intervals: [late] }])?.widthSeconds, 0)
  assert.equal(commonWindow([a, undefined]), undefined)
  const shorter = commonWindow([a, { ...b, completeBits: 5 }])
  assert.equal(shorter?.completeBits, 5)
  assert.equal(shorter?.widthSeconds, 1)
})
