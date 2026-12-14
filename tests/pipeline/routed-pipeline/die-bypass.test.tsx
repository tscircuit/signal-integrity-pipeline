import { test } from "bun:test"
import assert from "node:assert/strict"
import type { IbisConversionMetadata } from "@tscircuit/ibis-to-spice"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { DdrStrobe } from "../../fixtures/ddr-strobe"
import { renderSignals } from "../../fixtures/signal-render"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"

test.skipIf(
  process.env.SI_NATIVE_TESTS !== "1" ||
    !Bun.which("ngspice") ||
    !vendorAvailable(vendorModels.am335x.file) ||
    !vendorAvailable(vendorModels.ddr3.file),
)(
  "one aggregate die bypass serves three buffers sharing parallel package branches",
  async () => {
    const circuitJson = await renderSignals({
      tree: <DdrStrobe parallel />,
      expectedErrors: ["pcb_port_not_connected_error"],
    })
    const ibisSources = {
      "models/sprm552c.ibs": await loadVendorModel(vendorModels.am335x),
      "models/W631GG6MB-12.ibs": await loadVendorModel(vendorModels.ddr3),
    }
    // Synthetic sensitivity only. Neither value is a vendor specification.
    const swings: number[] = []
    // A unit-Q branch resonant at the bit rate also exercises both series elements.
    const omega = 2 * Math.PI * 800e6
    const c = 1e-9
    for (const [capacitanceF, resistanceOhms, inductanceH] of [
      [100e-12, 0, 0],
      [c, 0, 0],
      [c, 1 / (omega * c), 1 / (omega ** 2 * c)],
    ]) {
      const solver = new RoutedPipelineSolver({
        input: {
          ...syntheticPhysics,
          circuitJson,
          ibisSources,
          accuracy: "standard",
          ibisCorner: "typical",
          nearbyGapMm: 1,
          supplyImpedance: {
            resistanceOhms: 0,
            inductanceH: 0,
            dieBypass: [
              {
                signal: { component: "TX", port: "DQ" },
                capacitanceF,
                resistanceOhms,
                inductanceH,
              },
            ],
          },
        },
        context: { runSolver: createNativeSolver(), progress: () => undefined },
      })
      await solver.solveAsync()
      const [channel] = solver.getOutput().channelSimulations
      const assembly = channel.compiled.evidence.assembly as {
        metadata: IbisConversionMetadata
      }[]
      const counts = assembly.map(({ metadata }) =>
        metadata.packageRails?.railPins.map(
          (pin) => pin.physicalBranches?.length,
        ),
      )
      assert.deepEqual(counts, [
        [38, 7],
        [9, 9],
      ])
      const tx = channel.measurements.find((m) => m.name === "DIE_RAIL_0_0")!
      const rx = channel.measurements.find((m) => m.name === "DIE_RAIL_1_0")!
      const stamps = channel.compiled.deck
        .split("\n")
        .filter((line) => line.startsWith("CSIPDIE"))
      assert.equal(stamps.length, 1)
      const rails = assembly[0].metadata.packageRails!
      const { pullup, pulldown } = rails.buffers[0].nodes
      assert.equal(rails.buffers.length, 3)
      for (const buffer of rails.buffers) {
        assert.equal(buffer.nodes.pullup, pullup)
        assert.equal(buffer.nodes.pulldown, pulldown)
      }
      if (inductanceH) {
        assert.ok(
          channel.compiled.deck.includes(
            `RSIPDIE0 ${pullup} SIPDIE0r ${resistanceOhms}`,
          ),
        )
        assert.ok(
          channel.compiled.deck.includes(
            `LSIPDIE0 SIPDIE0r SIPDIE0l ${inductanceH}`,
          ),
        )
        assert.equal(stamps[0], `CSIPDIE0 SIPDIE0l ${pulldown} ${capacitanceF}`)
        continue
      }
      assert.equal(stamps[0], `CSIPDIE0 ${pullup} ${pulldown} ${capacitanceF}`)
      swings.push(tx.maximumV - tx.minimumV)
      assert.equal(tx.railRange?.outside, false)
      assert.equal(rx.railRange?.outside, true)
    }
    assert.ok(swings[0] > swings[1])
    const duplicate = new RoutedPipelineSolver({
      input: {
        ...syntheticPhysics,
        circuitJson,
        ibisSources,
        nearbyGapMm: 1,
        supplyImpedance: {
          resistanceOhms: 0,
          inductanceH: 0,
          dieBypass: ["DQ", "P"].map((port) => ({
            signal: { component: "TX", port },
            capacitanceF: 1e-9,
            resistanceOhms: 0,
            inductanceH: 0,
          })),
        },
      },
      context: {
        runSolver: async () => assert.fail("duplicate bypass reached ngspice"),
        progress: () => undefined,
      },
    })
    await assert.rejects(duplicate.solveAsync(), {
      code: "electrical_input",
      subjects: [{ kind: "option", id: "supplyImpedance.dieBypass[1]" }],
    })
  },
  120_000,
)
