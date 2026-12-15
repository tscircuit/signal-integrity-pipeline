import { test } from "bun:test"
import assert from "node:assert/strict"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import { cloneCircuitJson } from "../../../src/board"
import { TransientChannelSimulationPlanSolver } from "../../../src/pipeline"
import { circuitNodes } from "../../../src/simulation"
import { ChannelFixture } from "../../fixtures/channel-fixture"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { renderSignals } from "../../fixtures/signal-render"

test("the published SPICE names cannot change the node lookup", async () => {
  const circuitJson = await renderSignals({
    tree: <ChannelFixture route="series" />,
  })
  const solver = new TransientChannelSimulationPlanSolver({
    ...syntheticPhysics,
    circuitJson,
    ibisSources: { "models/sn74lvc1g04.ibs": routedVisualIbis },
  })
  solver.solve()
  const [plan] = solver.getOutput().experiments!
  const nodes = circuitNodes({
    ...plan,
    circuit: cloneCircuitJson(plan.circuitJson),
  })
  const port = plan.receiverPaths[0].fromSourcePortId
  const original = nodes.node(port)
  assert.notEqual(original, "0")
  assert.throws(() => {
    // @ts-expect-error Validated node names are readonly.
    nodes.mapping[port] = "0"
  }, TypeError)
  assert.equal(nodes.node(port), original)
  assert.equal(nodes.node(nodes.groundSourcePortId), "0")
})
