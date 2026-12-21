import { test } from "bun:test"
import assert from "node:assert/strict"
import { assembleShiftedSingleDeck } from "../../fixtures/shifted-single-route"

test("both SMT ports attach to the series ladder at centered and 0.05 mm off-center trace positions", async () => {
  for (const offsetMm of [0, 0.05]) {
    const { evidence, deck } = await assembleShiftedSingleDeck(offsetMm)
    const wires = evidence.wires
    assert.ok(Array.isArray(wires) && wires.length === 1)
    assert.equal(wires[0].startTouchesPad, true)
    assert.equal(wires[0].endTouchesPad, true)
    const endpoints = evidence.endpoint_nodes
    assert.ok(endpoints && typeof endpoints === "object")
    const nodes = Object.values(endpoints)
    assert.equal(new Set(nodes).size, 2)

    // A CPAD, buffer instance or .save directive is not a line attachment.
    // This fixture has no intermediate parts, vias or alternative paths.
    const seriesNodes = new Set<string>()
    for (const line of deck.split("\n")) {
      if (!line.startsWith("RARCD") && !line.startsWith("LARCL")) continue
      const [, left, right] = line.split(" ")
      seriesNodes.add(left)
      seriesNodes.add(right)
    }
    const detached = nodes.filter((node) => !seriesNodes.has(node))
    assert.deepEqual(
      detached,
      [],
      `pad nodes missing from series ladder at ${offsetMm} mm`,
    )
  }
})
