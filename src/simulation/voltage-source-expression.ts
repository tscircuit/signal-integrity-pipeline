import type { SimulationVoltageSource } from "circuit-json"
import { fail } from "./diagnostics"
import { finite } from "./finite"
import { MILLISECONDS_PER_SECOND } from "./netlist-shared"
import { value } from "./value"

/** Formats the source's DC or square-wave expression for the SPICE deck. */
export function voltageSourceExpression(
  source: SimulationVoltageSource,
): string {
  if (source.is_dc_source || !source.wave_shape) {
    return value({ input: source.voltage, label: "voltage source voltage" })
  }
  if (source.wave_shape !== "square") {
    return fail(
      "source_capability",
      `Voltage waveform ${source.wave_shape} is unsupported by this PCB backend`,
    )
  }
  let periodSeconds: number
  if (source.period === undefined) {
    periodSeconds =
      1 /
      finite({
        input: source.frequency,
        label: "source frequency",
        positive: true,
      })
  } else {
    periodSeconds =
      finite({
        input: source.period,
        label: "source period",
        positive: true,
      }) / MILLISECONDS_PER_SECOND
  }
  const amplitude = finite({
    input: source.peak_to_peak_voltage ?? source.voltage,
    label: "source amplitude",
  })
  let low = 0
  if (source.peak_to_peak_voltage !== undefined) {
    low =
      finite({ input: source.voltage, label: "source offset" }) - amplitude / 2
  }
  const high = low + amplitude
  const riseSeconds = (source.rise_time ?? 0) / MILLISECONDS_PER_SECOND
  const fallSeconds = (source.fall_time ?? 0) / MILLISECONDS_PER_SECOND
  if (
    !Number.isFinite(riseSeconds) ||
    riseSeconds <= 0 ||
    !Number.isFinite(fallSeconds) ||
    fallSeconds <= 0
  )
    fail(
      "source_edge",
      "Square voltage sources require explicit positive rise/fall times",
    )
  const lowValue = value({ input: low, label: "source low" })
  const highValue = value({ input: high, label: "source high" })
  const delaySeconds = (source.pulse_delay ?? 0) / MILLISECONDS_PER_SECOND
  const delay = value({ input: delaySeconds, label: "source delay" })
  const riseValue = value({
    input: riseSeconds,
    label: "source rise",
    positive: true,
  })
  const fallValue = value({
    input: fallSeconds,
    label: "source fall",
    positive: true,
  })
  let pulseWidthSeconds: number
  if (source.pulse_width === undefined) {
    pulseWidthSeconds =
      periodSeconds *
      finite({
        input: source.duty_cycle,
        label: "source duty cycle",
        positive: true,
      })
  } else {
    pulseWidthSeconds = source.pulse_width / MILLISECONDS_PER_SECOND
  }
  const width = value({
    input: pulseWidthSeconds,
    label: "source width",
    positive: true,
  })
  const periodValue = value({
    input: periodSeconds,
    label: "source period",
    positive: true,
  })
  return `PULSE(${lowValue} ${highValue} ${delay} ${riseValue} ${fallValue} ${width} ${periodValue})`
}
