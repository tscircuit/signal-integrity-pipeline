import { test } from "bun:test"
import assert from "node:assert/strict"
import { independentJobs } from "../../../../src/simulation/independent/independent-jobs"
import { linearDeck } from "../../../../src/simulation/independent/linear-deck"
import { independentDeck } from "../../../fixtures/independent-deck"

test("a finite feed or any crossing capacitor keeps dependent lines in a single solve", () => {
  for (const deck of [
    independentDeck.replace("Vref ref", "Rfeed src ref 1\nVref src"),
    independentDeck.replace(".save", "Ccross y z 1p\n.save"),
  ]) {
    const jobs = independentJobs(linearDeck(deck))
    assert.equal(jobs.length, 1)
    assert.ok(jobs[0].deck.includes(".tran 10p 2n 0 10p"))
    assert.ok(!jobs[0].deck.includes(".control"))
    assert.ok(!jobs[0].deck.includes("rel="))
  }
})
