import { test } from "bun:test"
import assert from "node:assert/strict"
import { Fragment } from "react"
import { sharedGap } from "../../../../src/simulation/transitions/shared-gap"
import { renderCoreBoard } from "../../../support/core-render"

test.todo(
  "four signals sharing seven stitches conserve return current and magnetic reciprocity",
  async () => {
    const positions = [
      [7.32, 1.25, 0.3],
      [1.92, 9.06, 0.2],
      [5.79, 7.86, 0.3],
      [2.67, 9.44, 0.2],
      [4.65, 3.61, 0.3],
      [3.96, 7.06, 0.3],
      [0, 7.72, 0.4],
      [6.74, 0.51, 0.3],
      [2.74, 5.99, 0.4],
      [4.78, 2.51, 0.2],
      [5.29, 3.19, 0.2],
    ]
    const circuit = await renderCoreBoard({
      tree: (
        <board
          width={22}
          height={22}
          layers={4}
          fabricatorPreset="jlcpcb_standard"
          routeRemaining={false}
          schematicDisabled
        >
          {["S0", "S1", "S2", "S3", "GND"].map((name) => (
            <Fragment key={name}>
              <net name={name} />
            </Fragment>
          ))}
          {positions.map(([x, y, drill], i) => {
            let net = "net.GND"
            if (i < 4) net = `net.S${i}`
            return (
              <Fragment key={x}>
                <via
                  name={`V${i}`}
                  pcbX={x}
                  pcbY={y}
                  layers={["top", "inner1", "inner2", "bottom"]}
                  holeDiameter={drill}
                  outerDiameter={drill + 0.14}
                  connectsTo={net}
                />
              </Fragment>
            )
          })}
        </board>
      ),
    })
    const vias = circuit.filter((v) => v.type === "pcb_via")
    const posts = positions.map(
      ([x, y]) => vias.find((v) => v.x === x && v.y === y)!,
    )
    assert.ok(posts.every(Boolean))
    const signals = posts.slice(0, 4).map((signal) => ({
      signal,
      direction: 1,
      lowerLeadMm: 0,
      upperLeadMm: 0,
    }))
    for (const subdivisions of [8, 12, 16]) {
      const rows = sharedGap({
        signals,
        candidates: posts.slice(4),
        height: 0.2,
        platingMm: 0.018,
        subdivisions,
      })
      for (const [i, row] of rows.entries()) {
        assert.ok(
          Math.abs(row.fractions.reduce((sum, v) => sum + v, 0) - 1) < 1e-12,
        )
        for (const [j, h] of row.inductanceH.entries())
          assert.equal(h, rows[j].inductanceH[i])
      }
    }
  },
)
