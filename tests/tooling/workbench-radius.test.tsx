import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import { syntheticPhysics } from "../../examples/synthetic-physics"
import { categorizeCopper } from "../../site/channel-inspector/copper"
import {
  editScopeRadius,
  stimulusRadius,
  withStimulusRadius,
} from "../../site/workbench/model/stimulus"
import { TransientChannelSimulationPlanSolver } from "../../src/pipeline"
import { Wire } from "../fixtures/copper-scope-board"
import { DaisyChainFixture } from "../fixtures/daisy-chain-fixture"
import { routedVisualIbis } from "../fixtures/routed-visual-fixture"
import { renderSignals } from "../fixtures/signal-render"

test("Workbench edits and exports the distance used by the planner", async () => {
  const circuit = await renderSignals({
    expectedErrors: ["pcb_port_not_connected_error"],
    tree: (
      <DaisyChainFixture
        routeFinalLeg
        boardWidthMm={40}
        nearbyCopperInclusionDistance="1mm"
      >
        <Wire name="NEIGHBOR" y={3} />
      </DaisyChainFixture>
    ),
  })
  const db = cju([...circuit])
  const simulation = db.simulation_pcb_transient_channel_simulation.list()[0]
  const id = simulation.simulation_pcb_transient_channel_simulation_id
  const edited = editScopeRadius({ circuit, id, radiusMm: 4 })
  const selected = cju([
    ...edited,
  ]).simulation_pcb_transient_channel_simulation.get(id)!
  const preview = categorizeCopper({
    circuit: edited,
    simulation: selected,
    distanceMm: 1,
  })
  assert.ok(preview.copper.some((c) => c.category === "near"))
  const saved = withStimulusRadius({ simulation: selected, defaultMm: 10 })
  const solver = new TransientChannelSimulationPlanSolver({
    ...syntheticPhysics,
    circuitJson: edited,
    nearbyGapMm: 10,
    ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
  })
  solver.solve()
  assert.deepEqual(
    [
      stimulusRadius({ simulation, defaultMm: 10 }),
      saved.nearby_copper_inclusion_distance,
      solver.getOutput().experiments![0].scope.nearbyGapMm,
    ],
    [1, 4, 4],
  )
})
