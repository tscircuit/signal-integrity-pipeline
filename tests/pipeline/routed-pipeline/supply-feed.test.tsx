import { test } from "bun:test"
import assert from "node:assert/strict"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { renderTwoTracePlanInput } from "../../fixtures/two-trace-plan-input"
import { vendorAvailable } from "../../fixtures/vendor-models"

test.skipIf(!Bun.which("ngspice") || !vendorAvailable("sn74lvc1g04.ibs"))(
  "board feed changes the receiver transient through the package",
  async () => {
    const input = await renderTwoTracePlanInput({
      props: {
        "bit-rate": "100Mbps",
        "duration-seconds": 18e-9,
        "data-pattern": "01",
      },
    })
    const feed = { resistanceOhms: 0.1, inductanceH: 1e-9, capacitanceF: 10e-9 }
    const minima: number[] = []
    const peaks: number[] = []
    for (const supplyImpedance of [
      undefined,
      feed,
      { ...feed, capacitanceF: 0 },
      { resistanceOhms: 0, inductanceH: 0 },
    ]) {
      const solver = new RoutedPipelineSolver({
        input: { ...input, supplyImpedance: supplyImpedance ?? "ideal" },
        context: { runSolver: createNativeSolver(), progress: () => undefined },
      })
      await solver.solveAsync()
      const [{ compiled, capture }] = solver.getOutput().channelSimulations
      assert.deepEqual(compiled.evidence.supply_impedance, supplyImpedance)
      const [probe] = capture.probes
      const rail = capture.probes.find((p) => p.name === "SUPPLY_0")
      if (supplyImpedance) {
        assert.ok(rail)
        minima.push(Math.min(...rail.voltageLevels))
        assert.ok(compiled.deck.includes("RPKG"))
        if (!supplyImpedance.resistanceOhms && !supplyImpedance.inductanceH) {
          assert.ok(!compiled.deck.includes("RFEED"))
          assert.ok(!compiled.deck.includes("LFEED"))
          assert.ok(rail.voltageLevels.every((v) => Math.abs(v - 3.3) < 1e-8))
          assert.ok(
            capture.probes.some(
              (p) =>
                p.name.startsWith("DIE_RAIL_") &&
                p.voltageLevels.some((v) => Math.abs(v - 3.3) > 0.001),
            ),
          )
        }
      } else assert.equal(rail, undefined)
      peaks.push(Math.max(...probe.voltageLevels))
      if (supplyImpedance) assert.ok(!compiled.deck.includes("VDIE"))
    }
    assert.ok(minima[0] < 3.3 && minima[0] > minima[1] + 0.01)
    assert.ok(Math.abs(peaks[1] - peaks[2]) > 0.001)
    assert.ok(Math.abs(peaks[0] - peaks[1]) > 1e-4)
    assert.ok(Math.abs(peaks[0] - peaks[3]) > 1e-4)
  },
  30000,
)
