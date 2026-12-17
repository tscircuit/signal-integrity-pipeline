import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { TeeJunctionBoard } from "../../fixtures/tee-junction-board"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"
import { renderCoreSignals } from "../../support/core-render"

/** A line feeding two equal lines sees Z0 / 2: it passes 2 Z0/2 / (Z0/2 + Z0) of the step. */
const TEE_TRANSMISSION = 2 / 3

/** Allowance for the receiver input capacitance at the junction and for cell discretisation. */
const TRANSMISSION_TOLERANCE = 0.02

/** The junction's first step is read after the edge and before any branch end reflects back. */
const PLATEAU_DELAY_SECONDS = 1e-9

/** The junction's rising edge is found at this voltage. */
const EDGE_VOLTS = 0.5

/** Symmetric branches must give the same waveform to within this. */
const SYMMETRY_VOLTS = 1e-3

/** One run's sample times and receiver waveforms, in receiver order. */
interface TeeCapture {
  timestampsSeconds: readonly number[]
  probes: (readonly number[])[]
}

/** Probe the receivers of one run and return their waveforms by receiver index. */
async function simulateTee({
  branched,
}: {
  branched: boolean
}): Promise<TeeCapture> {
  const solver = new RoutedPipelineSolver({
    input: {
      ...syntheticPhysics,
      circuitJson: await renderCoreSignals(
        <TeeJunctionBoard branched={branched} />,
      ),
      ibisSources: {
        "models/sn74lvc1g04.ibs": await loadVendorModel(vendorModels.cmos),
      },
      nearbyGapMm: 1,
    },
    context: { runSolver: createNativeSolver(), progress: () => undefined },
  })
  await solver.solveAsync()
  const [{ capture }] = solver.getOutput().channelSimulations
  assert.equal(capture.kind, "completed")
  const receivers = ["DATA_0", "DATA_1", "DATA_2"]
  const probes = receivers.flatMap((name) => {
    const probe = capture.probes.find((probe) => probe.name === name)
    if (!probe) return []
    return [probe.voltageLevels]
  })
  return { timestampsSeconds: capture.timestampsSeconds, probes }
}

/** Linearly interpolated voltage at one time. */
function voltageAt({
  timestampsSeconds,
  voltageLevels,
  timeSeconds,
}: {
  timestampsSeconds: readonly number[]
  voltageLevels: readonly number[]
  timeSeconds: number
}): number {
  const after = timestampsSeconds.findIndex((time) => time >= timeSeconds)
  const before = after - 1
  const span = timestampsSeconds[after] - timestampsSeconds[before]
  const fraction = (timeSeconds - timestampsSeconds[before]) / span
  return (
    voltageLevels[before] +
    fraction * (voltageLevels[after] - voltageLevels[before])
  )
}

/** The junction voltage one plateau delay after its first rising edge. */
function junctionStep({
  timestampsSeconds,
  voltageLevels,
}: {
  timestampsSeconds: readonly number[]
  voltageLevels: readonly number[]
}): number {
  const edge = voltageLevels.findIndex((volts) => volts >= EDGE_VOLTS)
  return voltageAt({
    timestampsSeconds,
    voltageLevels,
    timeSeconds: timestampsSeconds[edge] + PLATEAU_DELAY_SECONDS,
  })
}

test.skipIf(
  Bun.which("ngspice") === null || !vendorAvailable("sn74lvc1g04.ibs"),
)(
  "a routed tee passes two thirds of the step into its two branches",
  async () => {
    const straight = await simulateTee({ branched: false })
    const branched = await simulateTee({ branched: true })
    assert.equal(branched.probes.length, 3)
    const transmission =
      junctionStep({
        timestampsSeconds: branched.timestampsSeconds,
        voltageLevels: branched.probes[0],
      }) /
      junctionStep({
        timestampsSeconds: straight.timestampsSeconds,
        voltageLevels: straight.probes[0],
      })
    assert.ok(
      Math.abs(transmission - TEE_TRANSMISSION) < TRANSMISSION_TOLERANCE,
      `junction transmission ${transmission.toFixed(3)}`,
    )
    const [, upper, lower] = branched.probes
    const asymmetry = Math.max(
      ...upper.map((volts, index) => Math.abs(volts - lower[index])),
    )
    assert.ok(asymmetry < SYMMETRY_VOLTS, `branch asymmetry ${asymmetry} V`)
  },
)
