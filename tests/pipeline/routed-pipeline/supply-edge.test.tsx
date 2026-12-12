import { test } from "bun:test"
import assert from "node:assert/strict"
import React from "react"
import { TwoTraceBoard } from "../../../examples/routed/two-trace-board"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { plannedExperiment, renderSignals } from "../../fixtures/signal-render"
import { inverterModelPath } from "../../fixtures/two-trace-plan-input"

test("the retained supply fall limits the mesh and timestep", async () => {
  const board = TwoTraceBoard()
  const circuitJson = await renderSignals({
    tree: React.cloneElement(
      board,
      {},
      <>
        {board.props.children}
        <voltagesource
          name="REG"
          voltage={3.3}
          peakToPeakVoltage={0.05}
          waveShape="square"
          frequency="10MHz"
          riseTime="100ps"
          fallTime="50ps"
          connections={{ pin1: "net.VCC", pin2: "net.GND" }}
        />
      </>,
    ),
    expectedErrors: ["pcb_port_not_connected_error"],
  })
  const plan = plannedExperiment({
    circuitJson,
    ibisSources: { [inverterModelPath]: routedVisualIbis },
  })
  const source = plan.circuitJson.find(
    (record) => record.type === "simulation_voltage_source",
  )
  assert.ok(source && !source.is_dc_source)
  assert.equal(source?.wave_shape, "square")
  assert.ok(Math.abs(source!.fall_time! / 1000 - 50e-12) < 1e-20)
  assert.ok(Math.abs(plan.timing.fastestEdgeSeconds - 40e-12) < 1e-20)
  const run = plan.circuitJson.find(
    (record) => record.type === "simulation_experiment",
  )
  assert.ok(Math.abs(run!.time_per_step! / 1000 - 2e-12) < 1e-20)
})
