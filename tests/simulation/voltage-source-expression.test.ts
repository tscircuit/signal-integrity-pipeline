import { test } from "bun:test"
import assert from "node:assert/strict"
import type { SimulationVoltageSource } from "circuit-json"
import { voltageSourceExpression } from "../../src/simulation/voltage-source-expression"

test("voltageSourceExpression reports period and edge diagnostics for invalid period and NaN rise/fall", () => {
  const invalidPeriod: SimulationVoltageSource = {
    type: "simulation_voltage_source",
    simulation_voltage_source_id: "vs_period",
    is_dc_source: false,
    wave_shape: "square",
    voltage: 3.3,
    period: 0,
    duty_cycle: 0.5,
    rise_time: 1e-6,
    fall_time: 1e-6,
  }
  assert.throws(
    () => voltageSourceExpression(invalidPeriod),
    /source period: explicit finite positive value required/,
  )

  const nanEdge: SimulationVoltageSource = {
    type: "simulation_voltage_source",
    simulation_voltage_source_id: "vs_edge",
    is_dc_source: false,
    wave_shape: "square",
    voltage: 3.3,
    period: 1e-3,
    duty_cycle: 0.5,
    rise_time: Number.NaN,
    fall_time: 1e-6,
  }
  assert.throws(
    () => voltageSourceExpression(nanEdge),
    /explicit positive rise\/fall times/,
  )
})
