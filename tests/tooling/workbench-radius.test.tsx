import { test } from "bun:test"
import assert from "node:assert/strict"
import { cju } from "@tscircuit/circuit-json-util"
import {
  editScopeRadius,
  stimulusRadius,
  withStimulusRadius,
} from "../../site/workbench/model/stimulus"
import { TransientChannelSimulationPlanSolver } from "../../src/pipeline"
import { DaisyChainFixture } from "../fixtures/daisy-chain-fixture"
import { renderSignals } from "../fixtures/signal-render"
import { routedVisualIbis } from "../fixtures/routed-visual-fixture"
import { Wire } from "../fixtures/copper-scope-board"

test("Workbench radius edits currently leave the declared planner distance unchanged", async () => {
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
  const saved = withStimulusRadius({ simulation: selected, defaultMm: 10 })
  const solver = new TransientChannelSimulationPlanSolver({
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
    [10, 1, 1],
  )
})
