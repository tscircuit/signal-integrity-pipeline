import { test } from "bun:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { cju } from "@tscircuit/circuit-json-util"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { extractCopperGeometry } from "../../../src/board"
import { routeTransitions } from "../../../src/simulation"
import {
  CopperTrace,
  copperExperiment,
} from "../../fixtures/copper-geometry-board"
import { renderCoreBoard } from "../../support/core-render"

test("two signals share the magnetic field of one equidistant ground post", async () => {
  for (const reverse of [false, true]) {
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
          <net name="SIGNAL" />
          <net name="OTHER" />
          <net name="GND" />
          <via
            name="G"
            pcbX={Math.sqrt(3) / 2}
            pcbY={0}
            holeDiameter={0.1}
            outerDiameter={0.2}
            layers={["top", "inner1", "inner2", "inner3", "inner4", "bottom"]}
            connectsTo="net.GND"
          />
          <CopperTrace
            name="A"
            startY={-0.5}
            endLayer="bottom"
            width={0.1}
            points={[{ x: 4, y: 0, via: true, toLayer: "bottom" }]}
          />
          <CopperTrace
            name="B"
            net="net.OTHER"
            startY={0.5}
            startLayer={reverse ? "bottom" : "top"}
            endLayer={reverse ? "top" : "bottom"}
            width={0.1}
            points={[
              { x: 4, y: 0, via: true, toLayer: reverse ? "top" : "bottom" },
            ]}
          />
          <copperpour
            layer="inner1"
            connectsTo="net.GND"
            clearance={0.1}
            boardEdgeMargin={0.25}
            unbroken
          />
          <copperpour
            layer="inner4"
            connectsTo="net.GND"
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
    const { lines, records } = routeTransitions({
      circuit,
      scope,
      geometry,
      groundPort: cju([...circuit]).source_net.getWhere({ name: "GND" })!
        .source_net_id,
      endpoint: () => "0",
    })
    const vias = records.filter((r) => r.kind === "via")
    assert.equal(vias.length, 2)
    const couplings = lines.filter((line) => line.startsWith("K"))
    assert.equal(couplings.length, 1)
    const coefficient = Number(couplings[0].split(" ").at(-1))
    // Independent line-source solution in tools/reference/posts.py, 48 and 60 points.
    let expectedH = 393.183573281995e-12
    // Direct midpoint integration of the Neumann kernel. The two
    // signals are 1 mm apart, and both start and finish on outer layers.
    const layers = geometry.stackup.copperLayers
    const bottom = layers[0]
    const top = layers.at(-1)!
    const lengths = [
      layers[1].zMaxMm - (bottom.zMinMm + bottom.zMaxMm) / 2,
      (top.zMinMm + top.zMaxMm) / 2 - layers.at(-2)!.zMinMm,
    ]
    const intervals = 256
    for (const length of lengths) {
      const step = length / intervals
      for (let i = 0; i < intervals; i++) {
        for (let j = 0; j < intervals; j++) {
          expectedH += (1e-10 * step ** 2) / Math.hypot(1, (i - j) * step)
        }
      }
    }
    if (reverse) expectedH = -expectedH
    const self = lines.filter(
      (line) => line.startsWith("LVT0 ") || line.startsWith("LVT1 "),
    )
    const [a, b] = self.map((line) => Number(line.split(" ").at(-1)))
    const mutual = coefficient * Math.sqrt(a * b)
    assert.ok(Math.abs(mutual / expectedH - 1) < 1e-8)
    for (const via of vias) {
      const [entry] = via.mutualInductances as { henries: number }[]
      assert.ok(Math.abs(entry.henries / expectedH - 1) < 1e-8)
    }
    if (!Bun.which("ngspice")) continue
    // Isolate the emitted magnetic subnetwork. Unit AC current and open victim give Im(V2)=omega M.
    const hz = 1e6
    const deck = [
      "Shared via gap",
      "Itest 0 VT0end DC 0 AC 1",
      ...self,
      ...couplings,
      ".control",
      "set numdgt=14",
      `ac lin 1 ${hz} ${hz}`,
      "print imag(v(VT1end))",
      "quit",
      ".endc",
      ".end",
      "",
    ].join("\n")
    const output = execFileSync("ngspice", ["-b"], {
      input: deck,
      encoding: "utf8",
    })
    const voltage = Number(
      output
        .split("\n")
        .find((line) => line.includes("imag("))
        ?.split("=")
        .at(-1),
    )
    assert.ok(Math.abs(voltage / (2 * Math.PI * hz * expectedH) - 1) < 1e-8)
  }
})
