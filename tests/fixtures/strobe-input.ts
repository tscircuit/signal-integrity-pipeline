import type { strobeTiming } from "../../src/pipeline/strobe-timing"
import { routedVisualFixture } from "./routed-visual"

/** A single rising clock edge between two data transitions on the routed fixture. */
export async function strobeInput(): Promise<
  Parameters<typeof strobeTiming>[0]
> {
  const { root } = await routedVisualFixture()
  const [plan] = root.experimentsAfter("TransientChannelSimulationPlanSolver")
  const drive = plan.controls[plan.id].stimuli[0]
  return {
    clockProbe: "clock",
    stimulus: {
      ...drive,
      bit_duration_ms: 1e-6,
      start_time_ms: 0,
      transmission_pattern: {
        ...drive.transmission_pattern,
        bits: "01",
        repeat: true,
      },
    },
    times: [0, 1, 1.4, 1.6, 1.8, 1.9, 2, 2.4, 2.5].map((t) => t * 1e-9),
    clock: [0, 0, 0, 0, 2, 2, 2, 2, 2],
    data: [0, 0, 2, 2, 2, 2, 2, 0, 0],
    low: 0.5,
    high: 1.5,
    clockGuides: { low: 0.5, high: 1.5 },
  }
}
