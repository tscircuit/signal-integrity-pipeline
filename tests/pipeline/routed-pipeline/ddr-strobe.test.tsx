import { test } from "bun:test"
import assert from "node:assert/strict"
import type { IbisConversionMetadata } from "@tscircuit/ibis-to-spice"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { withIbisCorner } from "../../../src/pipeline/with-ibis-corner"
import { DdrStrobe } from "../../fixtures/ddr-strobe"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"
import { renderCoreSignals } from "../../support/core-render"
import { withProbeAtReceiverDie } from "../../support/with-probe-at-receiver-die"

test.skipIf(
  process.env.SI_NATIVE_TESTS !== "1" ||
    !Bun.which("ngspice") ||
    !vendorAvailable(vendorModels.am335x.file) ||
    !vendorAvailable(vendorModels.ddr3.file),
)(
  "800 Mbps differential strobe uses the receiver swing at the pin and die",
  async () => {
    for (const [slowStrobe, probeAtReceiverDie] of [
      [false, false],
      [false, true],
      [true, false],
      [true, true],
    ]) {
      let circuitJson = await renderCoreSignals(
        <DdrStrobe slowStrobe={slowStrobe} />,
      )
      if (probeAtReceiverDie)
        circuitJson = withProbeAtReceiverDie({ circuitJson })
      let ibisCorner: "typical" | "minimum" = "typical"
      if (slowStrobe) ibisCorner = "minimum"
      const ibisSources = {
        "models/sprm552c.ibs": await loadVendorModel(vendorModels.am335x),
        "models/W631GG6MB-12.ibs": await loadVendorModel(vendorModels.ddr3),
      }
      const solver = new RoutedPipelineSolver({
        input: {
          circuitJson: withIbisCorner({ circuitJson, ibisCorner }),
          ibisSources,
          accuracy: "standard",
          nearbyGapMm: 1,
        },
        context: { runSolver: createNativeSolver(), progress: () => undefined },
      })
      await solver.solveAsync()
      const [channel] = solver.getOutput().channelSimulations
      if (slowStrobe && probeAtReceiverDie) {
        const assembly = channel.compiled.evidence.assembly as {
          metadata: IbisConversionMetadata
        }[]
        const delays = assembly
          .flatMap((m) => m.metadata.switchingTails ?? [])
          .flatMap((t) => {
            if (!t.maxLeadingOverlapSeconds) return []
            return [Math.round(t.maxLeadingOverlapSeconds * 1e13) / 10]
          })
        assert.deepEqual(
          delays.toSorted((a, b) => a - b),
          [134.1, 134.1, 265.9, 265.9],
        )
        const timing = channel.measurements.find(
          (m) => m.name === "DATA_0",
        )?.strobe
        assert.ok(
          timing?.minimumAfterSeconds &&
            timing.minimumAfterSeconds > 0.47e-9 &&
            timing.minimumAfterSeconds < 0.51e-9,
        )
      }
      if (slowStrobe)
        assert.deepEqual(
          channel.measurements.find((m) => m.name === "DIE_RAIL_0_0")
            ?.railRange,
          { lowV: 1.425, highV: 1.575, outside: false },
        )
      {
        const clock = channel.measurements.find((m) => m.name === "DQS_0")
        assert.equal(clock?.guides?.low, -0.35)
        assert.equal(clock?.guides?.high, 0.35)
        assert.ok(clock?.margin?.sampledBits)
        const timing = channel.measurements.find(
          (m) => m.name === "DATA_0",
        )?.strobe
        assert.equal(timing?.clockProbe, "DQS_0")
        assert.equal(timing?.clockCheck, "differential-swing")
        assert.equal(timing?.differentialThresholdV, 0.35)
        assert.equal(timing?.completeEdges, 14)
        assert.equal(timing?.ambiguousEdges, 0)
        assert.equal(timing?.missedEdges, 0)
        for (const t of [
          timing?.minimumBeforeSeconds,
          timing?.minimumAfterSeconds,
        ])
          assert.ok(t && t > 0.3e-9 && t < 0.9e-9)
      }
    }
  },
  120_000,
)
