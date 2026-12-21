import assert from "node:assert/strict"
import type { LayerRef } from "circuit-json"
import { syntheticPhysics } from "../../examples/synthetic-physics"
import type { CircuitJson } from "../../src/board"
import type { Deck } from "../../src/model"
import { RoutedPipelineSolver } from "../../src/pipeline"
import { renderCoreSignals } from "../support/core-render"
import { quietDriverIbis } from "./routed-visual-fixture"
import Single from "./unit-single-ended"

/** Render the single-ended 0.30 mm pad / 0.20 mm trace fixture with a translated trace. */
export async function renderShiftedSingleCircuit({
  offsetMm,
  layer,
}: {
  offsetMm: number
  layer?: LayerRef
}): Promise<CircuitJson> {
  const rendered = await renderCoreSignals(<Single pattern="1" />)
  const traces = rendered.filter((record) => record.type === "pcb_trace")
  assert.equal(traces.length, 1)
  return rendered.map((record) => {
    if (record.type !== "pcb_trace") return record
    return {
      ...record,
      route: record.route.map((point) => {
        assert.equal(point.route_type, "wire")
        return {
          ...point,
          y: point.y + offsetMm,
          layer: layer ?? point.layer,
        }
      }),
    }
  })
}

/** Create a routed pipeline solver for the shifted single-ended fixture without starting ngspice. */
export function createShiftedSinglePipeline(
  circuitJson: CircuitJson,
): RoutedPipelineSolver {
  return new RoutedPipelineSolver({
    input: {
      ...syntheticPhysics,
      circuitJson,
      ibisSources: { "models/sn74lvc1g04.ibs": quietDriverIbis },
    },
    context: {
      progress: (): void => undefined,
      runSolver: async (): Promise<never> => {
        throw new Error("deck assembly must not start a native solver")
      },
    },
  })
}

/** Assemble the SPICE deck for the single-ended fixture at a given lateral y offset. */
export async function assembleShiftedSingleDeck(
  offsetMm: number,
): Promise<Deck> {
  const circuitJson = await renderShiftedSingleCircuit({ offsetMm })
  const root = createShiftedSinglePipeline(circuitJson)
  root.solveUntilStage("ChannelTransientAnalysisSolver")
  const { deck } = root.experimentsAfter("ChannelNetworkAssemblySolver")[0]
  assert.ok(deck)
  return deck
}
