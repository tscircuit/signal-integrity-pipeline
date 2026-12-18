import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import { CornerBranchBoard } from "../../fixtures/corner-branch-board"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"
import { renderCoreSignals } from "../../support/core-render"

/** A line feeding two equal lines sees Z0 / 2: it passes 2 Z0/2 / (Z0/2 + Z0) of the step. */
const TEE_TRANSMISSION = 2 / 3

/** Allowance for receiver input capacitance and cell discretisation. */
const TRANSMISSION_TOLERANCE = 0.02

/** Symmetric branches must give the same waveform to within this. */
const SYMMETRY_VOLTS = 1e-3

/** Read each receiver after its edge and before any reflection returns to the junction. */
const PLATEAU_DELAY_SECONDS = 1e-9

/** Each receiver's rising edge is found at this voltage. */
const EDGE_VOLTS = 0.5

/** One run's sample times and receiver waveforms, in receiver order. */
interface BranchCapture {
  timestampsSeconds: readonly number[]
  probes: (readonly number[])[]
}

/** Probe the receivers of one run and return their waveforms by receiver index. */
async function simulateBranch({
  branched,
}: {
  branched: boolean
}): Promise<BranchCapture> {
  const solver = new RoutedPipelineSolver({
    input: {
      ...syntheticPhysics,
      circuitJson: await renderCoreSignals(
        <CornerBranchBoard branched={branched} />,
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
  const probes = ["DATA_0", "DATA_1"].flatMap((name) => {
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

/** A receiver's voltage one plateau delay after its first rising edge. */
function plateau({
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
  "a port-to-net branch that ends on a trunk route point splits the step like a tee",
  async () => {
    const straight = await simulateBranch({ branched: false })
    const branched = await simulateBranch({ branched: true })
    assert.equal(branched.probes.length, 2)
    const open = plateau({
      timestampsSeconds: straight.timestampsSeconds,
      voltageLevels: straight.probes[0],
    })
    const transmission =
      plateau({
        timestampsSeconds: branched.timestampsSeconds,
        voltageLevels: branched.probes[0],
      }) / open
    assert.ok(
      Math.abs(transmission - TEE_TRANSMISSION) < TRANSMISSION_TOLERANCE,
      `tee transmission ${transmission.toFixed(3)}`,
    )
    const [upper, lower] = branched.probes
    const asymmetry = Math.max(
      ...upper.map((volts, index) => Math.abs(volts - lower[index])),
    )
    assert.ok(asymmetry < SYMMETRY_VOLTS, `branch asymmetry ${asymmetry} V`)
  },
)
