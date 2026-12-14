import { test } from "bun:test"
import assert from "node:assert/strict"
import { Fragment } from "react"
import { returnLoop } from "../../../../src/simulation/transitions/return-loop"
import { renderCoreBoard } from "../../../support/core-render"

test("unequal barrels on perpendicular axes match the independent wall potentials", async () => {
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
        {[
          [0, 0, 0.3],
          [0.6, 0, 0.2],
          [0, 0.8, 0.4],
        ].map(([x, y, drill], i) => (
          <Fragment key={drill}>
            <via
              name={`V${i}`}
              pcbX={x}
              pcbY={y}
              layers={["top", "inner1", "inner2", "bottom"]}
              holeDiameter={drill}
              outerDiameter={drill + 0.14}
              connectsTo={i === 0 ? "net.S" : "net.GND"}
            />
          </Fragment>
        ))}
      </board>
    ),
  })
  const [signal, ...candidates] = circuit
    .filter((v) => v.type === "pcb_via")
    .sort((a, b) => a.x + a.y - b.x - b.y)
  const loop = returnLoop({
    signal,
    candidates,
    signalSpan: [0, 0.2],
    returnSpan: [0, 0.2],
    platingMm: 0.018,
    subdivisions: 16,
  })
  // tools/reference/posts.py, 48 and 60 internal sources per wall.
  assert.ok(Math.abs(loop.inductanceH / 74.465173399792e-12 - 1) < 1e-9)
  assert.ok(Math.abs(loop.stitches[1].currentFraction - 0.505533970583) < 1e-8)
})
