import { test } from "bun:test"
import assert from "node:assert/strict"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { renderTwoTracePlanInput } from "../../fixtures/two-trace-plan-input"
import { vendorAvailable } from "../../fixtures/vendor-models"

test.skipIf(!Bun.which("ngspice") || !vendorAvailable("sn74lvc1g04.ibs"))(
  "IBIS corners reach bias, edge planning and native waveforms",
  async () => {
    const input = await renderTwoTracePlanInput({
      props: {
        "bit-rate": "100Mbps",
        "duration-seconds": 18e-9,
        "data-pattern": "01",
      },
    })
    const peaks: number[] = []
    const { runs, extremes } = await RoutedPipelineSolver.sweepIbisCorners({
      input,
      context: { runSolver: createNativeSolver(), progress: () => undefined },
    })
    assert.deepEqual(
      runs.map((run) => run.corner),
      ["minimum", "typical", "maximum"],
    )
    for (const { corner: ibisCorner, result } of runs) {
      const [{ id, compiled, capture, measurements }] =
        result.channelSimulations
      assert.equal(compiled.evidence.ibis_corner, ibisCorner)
      const supply = compiled.deck
        .split("\n")
        .find((line) => line.startsWith("VDECLARED0 "))
      assert.equal(
        Number(supply?.split(" ").at(-1)),
        { minimum: 3, typical: 3.3, maximum: 3.6 }[ibisCorner],
      )
      const data = measurements[0]
      assert.equal(data.maximumV, Math.max(...capture.probes[0].voltageLevels))
      assert.ok(data.guides?.firstHighSeconds)
      assert.ok(data.guides.highEntries >= 1)
      assert.equal(data.margin?.sampledBits, 2)
      assert.equal(data.margin?.missedCenters, 0)
      const victim = measurements[1].margin!
      assert.equal(victim.missedCenters, 0)
      if (ibisCorner === "maximum") {
        assert.ok(victim.constantPatternMarginV! < -0.6)
        assert.ok(
          victim.outsideBandSeconds! > 0.3e-9 &&
            victim.outsideBandSeconds! < 0.6e-9,
        )
      } else assert.equal(victim.outsideBandSeconds, 0)
      assert.equal(measurements[2].margin, undefined)
      const file = result.files[`channelSimulations/${id}/measurements.json`]
      assert.deepEqual(JSON.parse(file)[1].margin, victim)
      peaks.push(Math.max(...capture.probes[0].voltageLevels))
    }
    const edges = runs.map(
      ({ result }) =>
        (
          result.channelSimulations[0].compiled.evidence.options as {
            riseSeconds: number
          }
        ).riseSeconds,
    )
    assert.ok(edges[0] > edges[1] && edges[1] > edges[2])
    assert.equal(extremes[0].peak.corner, "maximum")
    assert.equal(extremes[0].trough.corner, "minimum")
    assert.equal(extremes[1].constantPattern?.corner, "maximum")
    assert.ok(extremes[1].constantPattern!.volts < -0.6)
    const die = extremes.find((probe) => probe.name === "DATA_0_DIE")
    assert.equal(die?.peak.corner, "maximum")
    assert.ok(die!.peak.volts > peaks[2])
    assert.ok(extremes.some((probe) => probe.name.startsWith("DIE_RAIL_")))
    assert.ok(peaks[2] > 4.9 && peaks[2] < 5.2)
    assert.ok(peaks[0] < peaks[1] && peaks[1] < peaks[2])
  },
  60000,
)
