import { expect, test } from "bun:test"
import { simulationStackup } from "../../../src/board/simulation-stackup"
import { measuredStackup } from "../../fixtures/measured-stackup"

test("missing, conflicting, ambiguous and repeated frequency rows are rejected", async () => {
  for (const frequencies of [[], [5e8], [1e8, 1e9], [1e9, 1e9]]) {
    const input = await measuredStackup(frequencies)
    expect(() => simulationStackup(input)).toThrow(
      expect.objectContaining({ code: "stackup" }),
    )
  }
})
