import { test } from "bun:test"
import assert from "node:assert/strict"
import type { IbisConversionMetadata } from "@tscircuit/ibis-to-spice"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { DdrStrobe } from "../../fixtures/ddr-strobe"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"
import { renderCoreSignals } from "../../support/core-render"

test.skipIf(
  process.env.SI_NATIVE_TESTS !== "1" ||
    !Bun.which("ngspice") ||
    !vendorAvailable(vendorModels.am335x.file) ||
    !vendorAvailable(vendorModels.ddr3.file),
)(
  "800 Mbps differential strobe uses the receiver swing at the pin and die",
  async () => {
    for (const { slowStrobe, lengthMm } of [
      { slowStrobe: false, lengthMm: 8 },
      { slowStrobe: true, lengthMm: 8 },
      { slowStrobe: true, lengthMm: 75 },
    ]) {
      const circuitJson = await renderCoreSignals(
        <DdrStrobe slowStrobe={slowStrobe} lengthMm={lengthMm} />,
      )
      let ibisCorner: "typical" | "minimum" = "typical"
      if (slowStrobe) ibisCorner = "minimum"
      const ibisSources = {
        "models/sprm552c.ibs": await loadVendorModel(vendorModels.am335x),
        "models/W631GG6MB-12.ibs": await loadVendorModel(vendorModels.ddr3),
      }
      const solver = new RoutedPipelineSolver({
        input: {
          circuitJson,
          ibisSources,
          accuracy: "standard",
          ibisCorner,
          nearbyGapMm: 1,
        },
        context: { runSolver: createNativeSolver(), progress: () => undefined },
      })
      await solver.solveAsync()
      const [channel] = solver.getOutput().channelSimulations
      if (slowStrobe) {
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
          (m) => m.name === "DATA_0_DIE",
        )?.strobe
        assert.ok(
          timing?.minimumAfterSeconds &&
            timing.minimumAfterSeconds > 0.47e-9 &&
            timing.minimumAfterSeconds < 0.51e-9,
        )
      }
      if (lengthMm === 75) {
        const timing = channel.measurements.find(
          (m) => m.name === "DATA_0_DIE",
        )?.strobe
        assert.ok(timing)
        assert.equal(timing.completeEdges, 13)
        assert.equal(timing.ambiguousEdges, 0)
        assert.equal(timing.missedEdges, 0)
        assert.ok(timing.minimumClockDelaySeconds! < timing.periodSeconds)
        assert.ok(timing.maximumClockDelaySeconds! > timing.periodSeconds)
        assert.ok(
          Math.abs(timing.peakToPeakClockDelaySeconds! - 30e-12) < 3e-12,
        )
        continue
      }
      assert.deepEqual(
        channel.measurements.find((m) => m.name === "DIE_RAIL_0_0")?.railRange,
        { lowV: 1.425, highV: 1.575, outside: false },
      )
      for (const suffix of ["", "_DIE"]) {
        const clock = channel.measurements.find(
          (m) => m.name === `DQS_0${suffix}`,
        )
        assert.equal(clock?.guides?.low, -0.35)
        assert.equal(clock?.guides?.high, 0.35)
        assert.ok(clock?.margin?.sampledBits)
        const timing = channel.measurements.find(
          (m) => m.name === `DATA_0${suffix}`,
        )?.strobe
        assert.equal(timing?.clockProbe, `DQS_0${suffix}`)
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
  300_000,
)
