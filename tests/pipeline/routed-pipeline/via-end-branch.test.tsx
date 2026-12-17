import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { createNativeSolver } from "../../../src/adapters"
import { RoutedPipelineSolver } from "../../../src/pipeline"
import {
  loadVendorModel,
  vendorAvailable,
  vendorModels,
} from "../../fixtures/vendor-models"
import { ViaEndBranchBoard } from "../../fixtures/via-end-branch-board"
import { renderCoreSignals } from "../../support/core-render"

/** Without the branch the near receiver ends the line; with it the junction sees Z0, not an open end. */
const NEAR_TRANSMISSION = 1 / 2

/** The equal branch continues the line, so the far receiver doubles the whole step like an open end. */
const FAR_TRANSMISSION = 1

/** Allowance for the via, the 2 mm rise to the near receiver and receiver input capacitance. */
const TRANSMISSION_TOLERANCE = 0.03

/** Read each receiver after its edge and before any reflection returns: two 150 mm flights take 2.1 ns. */
const PLATEAU_DELAY_SECONDS = 1.8e-9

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
        <ViaEndBranchBoard branched={branched} />,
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
  "a port-to-net branch that ends on a trunk via carries the step on past the junction",
  async () => {
    const straight = await simulateBranch({ branched: false })
    const branched = await simulateBranch({ branched: true })
    assert.equal(branched.probes.length, 2)
    const open = plateau({
      timestampsSeconds: straight.timestampsSeconds,
      voltageLevels: straight.probes[0],
    })
    const [near, far] = branched.probes.map(
      (voltageLevels) =>
        plateau({
          timestampsSeconds: branched.timestampsSeconds,
          voltageLevels,
        }) / open,
    )
    assert.ok(
      Math.abs(near - NEAR_TRANSMISSION) < TRANSMISSION_TOLERANCE,
      `near receiver transmission ${near.toFixed(3)}`,
    )
    assert.ok(
      Math.abs(far - FAR_TRANSMISSION) < TRANSMISSION_TOLERANCE,
      `far receiver transmission ${far.toFixed(3)}`,
    )
  },
)
