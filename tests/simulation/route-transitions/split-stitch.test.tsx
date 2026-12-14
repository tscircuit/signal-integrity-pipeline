import { expect, test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { Fragment } from "react"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { Diagnostic } from "../../../src"
import { extractCopperGeometry, polygonContains } from "../../../src/board"
import type { Copper } from "../../../src/model"
import {
  type RouteTransitions,
  routeTransitions,
} from "../../../src/simulation"
import { requireReturnPath } from "../../../src/simulation/require-return-path"
import {
  CopperTrace,
  copperExperiment,
} from "../../fixtures/copper-geometry-board"
import { renderCoreBoard } from "../../support/core-render"

/** Extracted signal transition and copper at the movable ground stitch. */
interface StitchFixture {
  records: RouteTransitions["records"]
  via: RouteTransitions["records"][number]
  stitch: Copper["vias"][number]
  upper: Copper["pours"]
  lower: Copper["pours"][number]
}

/** The trace waypoint is relative to its start at -4 mm, so the signal via is at the origin. */
async function splitStitch(y: -2 | 2): Promise<StitchFixture> {
  const circuit = await renderCoreBoard({
    tree: (
      <board
        allowBlindAndBuriedVias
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
    circuit,
    copperScope: scope,
    referenceEdgeLimitMm: 2,
    copperConductivitySm: syntheticPhysics.materials.copperConductivitySm,
  })
  const ground = cju([...circuit]).source_net.getWhere({ name: "GND" })
  if (!ground) throw new Error("Missing GND")
  const { records } = routeTransitions({
    circuit,
    scope,
    geometry,
    groundPort: ground.source_net_id,
    endpoint: ({ wire }) => wire.layer,
  })
  const via = records.find((r) => r.kind === "via")
  const signal = geometry.vias.find((v) => v.point[0] === 0 && v.point[1] === 0)
  const stitch = geometry.vias.find((v) => v.point[0] === 0 && v.point[1] === y)
  if (
    !via ||
    !signal ||
    !stitch?.pcbViaId ||
    via.id !== signal.pcbViaId ||
    !scope.extractedPcbViaIds.includes(stitch.pcbViaId) ||
    stitch.sourceNetId !== ground.source_net_id
  )
    throw new Error("Expected signal via and in-scope GND stitch 2 mm apart")
  const anchors = geometry.vias.filter((v) => v.point[0] === -3)
  if (
    anchors.length !== 2 ||
    !anchors.every((v) => v.layers.join(",") === "top,inner1")
  )
    throw new Error("Pour anchors must stop at inner1")
  const upper = geometry.pours.filter((p) => p.layer === "inner1")
  const lower = geometry.pours.find((p) => p.layer === "inner4")
  if (!lower || lower.sourceNetId !== ground.source_net_id)
    throw new Error("Missing lower reference")
  return { records, via, stitch, upper, lower }
}

test("a stitch on both referenced GND pours closes the return path", async () => {
  const { records, via, stitch, upper, lower } = await splitStitch(-2)
  assert.deepEqual(stitch.layers, [
    "top",
    "inner1",
    "inner2",
    "inner3",
    "inner4",
    "bottom",
  ])
  assert.equal(upper.length, 2)
  const [reference, island] = upper
  assert.equal(reference.sourceNetId, stitch.sourceNetId)
  assert.equal(island.sourceNetId, stitch.sourceNetId)
  expect(via.references).toEqual([
    expect.objectContaining({ pcbCopperPourId: reference.pcbCopperPourId }),
    expect.objectContaining({ pcbCopperPourId: lower.pcbCopperPourId }),
  ])
  assert.equal(
    polygonContains({ point: stitch.point, polygon: reference.polygon }),
    true,
  )
  assert.equal(
    polygonContains({ point: stitch.point, polygon: island.polygon }),
    false,
  )
  assert.ok(polygonContains({ point: stitch.point, polygon: lower.polygon }))
  assert.equal(via.nearestGroundVia, stitch.pcbViaId)
  assert.equal(via.groundViaDistanceMm, 2)
  assert.equal(via.unresolvedReturn, undefined)
  assert.ok(Number(via.returnInductanceH) > 0)
  assert.doesNotThrow(() => requireReturnPath(records))
})

test("a stitch on a separate GND island leaves the signal via unresolved", async () => {
  const { records, via, stitch, upper, lower } = await splitStitch(2)
  assert.deepEqual(stitch.layers, [
    "top",
    "inner1",
    "inner2",
    "inner3",
    "inner4",
    "bottom",
  ])
  assert.equal(upper.length, 2)
  const [reference, island] = upper
  assert.equal(reference.sourceNetId, stitch.sourceNetId)
  assert.equal(island.sourceNetId, stitch.sourceNetId)
  expect(via.references).toEqual([
    expect.objectContaining({ pcbCopperPourId: reference.pcbCopperPourId }),
    expect.objectContaining({ pcbCopperPourId: lower.pcbCopperPourId }),
  ])
  assert.equal(
    polygonContains({ point: stitch.point, polygon: reference.polygon }),
    false,
  )
  assert.equal(
    polygonContains({ point: stitch.point, polygon: island.polygon }),
    true,
  )
  assert.ok(polygonContains({ point: stitch.point, polygon: lower.polygon }))
  assert.equal(via.nearestGroundVia, null)
  assert.equal(via.unresolvedReturn, true)
  assert.equal(via.returnInductanceH, null)
  assert.throws(
    () => requireReturnPath(records),
    (error) => {
      assert.ok(error instanceof Diagnostic)
      assert.equal(error.domain, "simulation")
      assert.equal(error.code, "supply_reference")
      assert.match(error.text, /unresolved reference transfer/)
      assert.deepEqual(error.subjects, [{ kind: "record", id: via.id }])
      return true
    },
  )
})
