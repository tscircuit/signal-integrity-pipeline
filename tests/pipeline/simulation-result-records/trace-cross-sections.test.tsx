import { test } from "bun:test"
import assert from "node:assert/strict"
import { type PcbTrace, simulation_pcb_trace_cross_section } from "circuit-json"
import { simulationResultRecords } from "../../../src/pipeline"
import { distanceToTraceMm } from "../../fixtures/distance-to-trace-mm"
import { routedVisualFixture } from "../../fixtures/routed-visual"

/** Board coordinates are exact here; allow only floating-point rounding. */
const ON_TRACE_TOLERANCE_MM = 1e-9

test("two parallel traces give one cross-section per trace, centered on its own trace, with ends on the trace", async () => {
  const { root } = await routedVisualFixture()
  const inspection = JSON.stringify(root.getOutput())
  const experiments = root.experimentsAfter("ChannelTransientAnalysisSolver")
  const crossSections = simulationResultRecords({ experiments }).filter(
    (record) => record.type === "simulation_pcb_trace_cross_section",
  )
  assert.equal(
    JSON.stringify(root.getOutput()),
    inspection,
    "the routed inspection is unchanged",
  )
  const [experiment] = experiments
  const [section] = experiment.rlgc!.solvedWireSections
  assert.equal(experiment.rlgc!.solvedWireSections.length, 1)
  assert.equal(section.wires.length, 2)
  assert.equal(crossSections.length, 2, "one section times two wires")
  const traces = experiment.circuitJson.filter(
    (record): record is PcbTrace => record.type === "pcb_trace",
  )
  assert.deepEqual(
    crossSections.map((record) => record.pcb_trace_id),
    section.wires.map((wire) => wire.pcbTraceId),
  )
  for (const record of crossSections) {
    assert.deepEqual(simulation_pcb_trace_cross_section.parse(record), record)
    assert.equal(
      record.simulation_pcb_transient_channel_simulation_id,
      experiment.id,
    )
    const own = record.conductors.filter(
      (conductor) => conductor.pcb_trace_id === record.pcb_trace_id,
    )
    assert.equal(own.length, 1)
    assert.equal(own[0].x, 0, "the record's own trace is at x = 0")
    const other = record.conductors.find(
      (conductor) => conductor.pcb_trace_id !== record.pcb_trace_id,
    )!
    assert.ok(Math.abs(Math.abs(other.x) - 0.35) < 1e-12, "0.35 mm pitch")
    assert.ok(own[0].z > 1.5, "top copper, measured from the board bottom")
    assert.equal(record.reference_planes.length, 1)
    assert.equal(record.reference_planes[0].layer, "bottom")
    assert.ok(
      record.dielectric_layers.some(
        (layer) => layer.material_name === "NP-155F core",
      ),
    )
    const trace = traces.find(
      (candidate) => candidate.pcb_trace_id === record.pcb_trace_id,
    )!
    for (const point of [record.start, record.end])
      assert.ok(
        distanceToTraceMm({ point, trace }) < ON_TRACE_TOLERANCE_MM,
        `${record.pcb_trace_id}: (${point.x}, ${point.y}) is on the trace`,
      )
    assert.ok(
      Math.hypot(record.end.x - record.start.x, record.end.y - record.start.y) >
        7.99,
      "the section spans the 8 mm parallel run",
    )
    const [matrices] = record.matrices!
    assert.equal(matrices.frequency_hz, 1e9)
    assert.ok(matrices.resistance_ohms_per_meter[0][0] > 0)
    assert.ok(matrices.inductance_henries_per_meter[0][0] > 0)
    assert.ok(matrices.capacitance_farads_per_meter[0][0] > 0)
    assert.ok(matrices.conductance_siemens_per_meter[0][0] > 0)
  }
}, 120000)
