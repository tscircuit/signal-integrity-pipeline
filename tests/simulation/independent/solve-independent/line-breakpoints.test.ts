import { test } from "bun:test"
import assert from "node:assert/strict"
import { ChannelTransientAnalysisSolver } from "../../../../src"
import { independentDeck } from "../../../fixtures/independent-deck"

test("only explicit boolean opt-in relaxes every lossless line while preserving the rest of each job", async () => {
  const runs: string[][] = []
  for (const relaxLineBreakpoints of [undefined, false, true]) {
    const decks: string[] = []
    const result = await ChannelTransientAnalysisSolver.solveIndependent({
      deck: independentDeck,
      relaxLineBreakpoints,
      sampleStepSeconds: 5e-12,
      runSolver: async ({ files }) => {
        const deck = files["simulation.cir"]
        decks.push(deck)
        const saves = deck
          .split("\n")
          .find((l) => l.startsWith(".save "))!
          .split(" ")
          .slice(1)
        const row = saves.map(() => "0").join(" ")
        const raw = [
          "Title: test",
          "Flags: real",
          `No. Variables: ${1 + saves.length}`,
          "No. Points: 2",
          "Variables:",
          "0 time time",
          ...saves.map((s, i) => `${i + 1} ${s} voltage`),
          "Values:",
          `0 0 ${row}`,
          `1 2e-9 ${row}`,
          "",
        ].join("\n")
        return { files: { "waveform.raw": raw }, stdout: "", stderr: "" }
      },
    })
    assert.equal(result.relaxLineBreakpoints, relaxLineBreakpoints === true)
    runs.push(decks)
  }
  assert.equal(runs[0].length, 2)
  assert.deepEqual(runs[0], runs[1])
  assert.equal(runs[0].join("").includes("REL="), false)
  assert.deepEqual(
    runs[2],
    runs[0].map((deck) =>
      deck
        .split("\n")
        .map((line) => {
          if (line.startsWith("t")) return `${line} REL=2`
          return line
        })
        .join("\n"),
    ),
  )
})
