import { test } from "bun:test"
import assert from "node:assert/strict"
import { Fragment } from "react"
import { sharedGap } from "../../../../src/simulation/transitions/shared-gap"
import { renderCoreBoard } from "../../../support/core-render"

test("four signals sharing seven stitches conserve return current and magnetic reciprocity", async () => {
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
  // tools/reference/posts.py imposes unit currents with interior line sources.
  // All entries agree to eight decimal places in pH at 48 and 60 sources.
  const referencePh = [
    [107.1786082, 5.16028459, 9.75176644, 6.15897488],
    [5.16028459, 153.08582216, 22.50721765, 80.18079475],
    [9.75176644, 22.50721765, 145.2741759, 29.45371951],
    [6.15897488, 80.18079475, 29.45371951, 161.80803866],
  ]
  const last = [0.10399931, 0.03156733, 0.07673863, 0.03810969]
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
      assert.ok(Math.abs(row.fractions.at(-1)! - last[i]) < 1e-8)
      for (const [j, h] of row.inductanceH.entries()) {
        assert.ok(Math.abs(h * 1e12 - referencePh[i][j]) < 1e-6)
        assert.equal(h, rows[j].inductanceH[i])
      }
    }
  }

  // Unequal upper leads between the first two posts. The other two
  // ports only have lower leads and must stay isolated from the uppers.
  const lengths = [0.14, 0.31]
  const leads = sharedGap({
    signals: signals.map((s, i) => {
      if (i < 2) return { ...s, upperLeadMm: lengths[i] }
      return { ...s, lowerLeadMm: 0.1 }
    }),
    candidates: posts.slice(4),
    height: 0.2,
    platingMm: 0.018,
    subdivisions: 12,
  })
  const d = Math.hypot(posts[0].x - posts[1].x, posts[0].y - posts[1].y)
  const [a, b] = lengths
  const intervals = 128
  let mutualPh = 0
  for (let i = 0; i < intervals; i++) {
    for (let j = 0; j < intervals; j++) {
      const z = ((i + 0.5) * a - (j + 0.5) * b) / intervals
      mutualPh += (100 * a * b) / (intervals ** 2 * Math.hypot(d, z))
    }
  }
  assert.ok(
    Math.abs(leads[0].inductanceH[1] * 1e12 - referencePh[0][1] - mutualPh) <
      1e-6,
  )
  assert.ok(Math.abs(leads[0].inductanceH[2] * 1e12 - referencePh[0][2]) < 1e-6)
})
