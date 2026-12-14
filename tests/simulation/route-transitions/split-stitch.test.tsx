import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { Fragment } from "react"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { extractCopperGeometry } from "../../../src/board"
import { routeTransitions } from "../../../src/simulation"
import { requireReturnPath } from "../../../src/simulation/require-return-path"
import {
  CopperTrace,
  copperExperiment,
} from "../../fixtures/copper-geometry-board"
import { renderCoreBoard } from "../../support/core-render"

test("a stitch on a separate ground island cannot close the reference change", async () => {
  for (const y of [2, 0.6]) {
    const circuit = await renderCoreBoard({
      tree: (
        <board
          width={12}
          height={8}
          layers={6}
          thickness={1}
          fabricatorPreset="jlcpcb_standard"
          pcbStyle={{ viaPadDiameter: 0.2, viaHoleDiameter: 0.1 }}
          routeRemaining={false}
          schematicDisabled
        >
          <net name="GND" />
          <net name="SIGNAL" />
          <via
            name="G"
            pcbX={0}
            pcbY={y}
            layers={["top", "inner1", "inner2", "inner3", "inner4", "bottom"]}
            holeDiameter={0.1}
            outerDiameter={0.2}
            connectsTo="net.GND"
          />
          <CopperTrace
            name="DDR"
            endLayer="bottom"
            width={0.1}
            points={[{ x: 4, y: 0, via: true, toLayer: "bottom" }]}
          />
          {[
            [-3, 1],
            [1.5, 3],
          ].map(([low, high]) => (
            <Fragment key={low}>
              {/* Anchor both islands without connecting the two layers. */}
              <via
                pcbX={-3}
                pcbY={(low + high) / 2}
                fromLayer="top"
                toLayer="inner1"
                holeDiameter={0.1}
                outerDiameter={0.2}
                connectsTo="net.GND"
              />
              <copperpour
                name={`P${low}`}
                connectsTo="net.GND"
                layer="inner1"
                clearance={0.1}
                unbroken
                outline={[
                  { x: -5, y: low },
                  { x: 5, y: low },
                  { x: 5, y: high },
                  { x: -5, y: high },
                ]}
              />
            </Fragment>
          ))}
          <copperpour
            name="LOWER"
            connectsTo="net.GND"
            layer="inner4"
            clearance={0.1}
            boardEdgeMargin={0.25}
            unbroken
          />
        </board>
      ),
    })
    const { scope } = copperExperiment({ circuit, distanceMm: 4 })
    const geometry = extractCopperGeometry({
      referenceEdgeLimitMm: 2,
      copperConductivitySm: syntheticPhysics.materials.copperConductivitySm,
      circuit,
      copperScope: scope,
    })
    const { records } = routeTransitions({
      circuit,
      scope,
      geometry,
      groundPort: cju([...circuit]).source_net.getWhere({ name: "GND" })!
        .source_net_id,
      endpoint: ({ wire }) => wire.layer,
    })
    const via = records.find((r) => r.kind === "via")!
    assert.equal(geometry.pours.filter((p) => p.layer === "inner1").length, 2)
    assert.equal(via.unresolvedReturn === true, y === 2)
    if (y === 2) {
      assert.equal(via.nearestGroundVia, null)
      assert.throws(() => requireReturnPath(records), {
        code: "supply_reference",
        subjects: [{ kind: "record", id: via.id }],
      })
    } else assert.ok(Number(via.returnInductanceH) > 0)
  }
})
