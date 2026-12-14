import { test } from "bun:test"
import assert from "node:assert/strict"
import { Fragment } from "react"
import { returnLoop } from "../../../../src/simulation/transitions/return-loop"
import { renderCoreBoard } from "../../../support/core-render"

test("rotating three barrels preserves the ideal plane boundary solution", async () => {
  // Independent internal line sources in tools/reference/posts.py.
  const referencePh = 88.395613703112
  const baseline = new Map<number, number>()
  for (const angle of [0, Math.PI / 8, Math.PI / 12]) {
    const circuit = await renderCoreBoard({
      tree: (
        <board
          width={12}
          height={12}
          layers={4}
          fabricatorPreset="jlcpcb_standard"
          routeRemaining={false}
          schematicDisabled
        >
          <net name="GND" />
          <net name="S" />
          {[0, 0.6, 1.2].map((d, i) => (
            <Fragment key={d}>
              <via
                name={`V${i}`}
                pcbX={d * Math.cos(angle)}
                pcbY={d * Math.sin(angle)}
                layers={["top", "inner1", "inner2", "bottom"]}
                holeDiameter={0.3}
                outerDiameter={0.44}
                connectsTo={i === 0 ? "net.S" : "net.GND"}
              />
            </Fragment>
          ))}
        </board>
      ),
    })
    const [signal, ...candidates] = circuit
      .filter((v) => v.type === "pcb_via")
      .sort((a, b) => a.x - b.x)
    assert.equal(candidates.length, 2)
    let previous = Infinity
    for (const subdivisions of [8, 12, 16]) {
      const loop = returnLoop({
        signal,
        candidates,
        signalSpan: [0, 0.2],
        returnSpan: [0, 0.2],
        platingMm: 0.018,
        subdivisions,
      })
      const error = Math.abs((loop.inductanceH * 1e12) / referencePh - 1)
      assert.ok(
        error < previous,
        `angle ${angle}, mesh ${subdivisions}: ${error}`,
      )
      if (angle === 0) baseline.set(subdivisions, loop.inductanceH)
      const ratio = loop.inductanceH / baseline.get(subdivisions)!
      assert.ok(Math.abs(ratio - 1) < 1e-12)
      previous = error
    }
    assert.ok(previous < 1e-9)
  }
})
