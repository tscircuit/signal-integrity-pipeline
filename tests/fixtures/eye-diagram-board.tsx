import { simulation } from "@tscircuit/core"
import React from "react"
import { TwoTraceBoard } from "../../examples/routed/two-trace-board"
import { syntheticPhysics } from "../../examples/synthetic-physics"
import { createNativeSolver } from "../../src/adapters"
import type { CircuitJson } from "../../src/board"
import { RoutedPipelineSolver } from "../../src/pipeline"
import { renderCoreSignals } from "../support/core-render"
import { loadVendorModel, vendorModels } from "./vendor-models"

/** 128 bits: one full PRBS7 period plus the first bit of the next. */
const EYE_BITS = 128
const EYE_BIT_RATE_BPS = 400e6

/** A solved DDR3 coupon whose board declares an eye diagram over the DATA channel. */
interface EyeDiagramFixture {
  root: RoutedPipelineSolver
  /** The board as core rendered it, including its `simulation_eye_diagram`. */
  circuitJson: CircuitJson
}

/** Run the two-trace DDR3 coupon's PRBS7 DATA for 128 bits through ngspice, with a `<simulation.eyediagram>` on DATA. */
export async function eyeDiagramFixture(): Promise<EyeDiagramFixture> {
  const board = TwoTraceBoard({
    "ddr-coupon": true,
    "bit-rate": `${EYE_BIT_RATE_BPS / 1e6}Mbps`,
    "data-pattern": "prbs7",
    "duration-seconds": EYE_BITS / EYE_BIT_RATE_BPS,
  })
  const tree = React.cloneElement(
    board,
    {},
    ...React.Children.toArray(board.props.children),
    <simulation.eyediagram
      key="eye"
      name="DATA_EYE"
      simulationRef="TWO"
      channelRef={["DATA"]}
    />,
  )
  const circuitJson = await renderCoreSignals(tree)
  const root = new RoutedPipelineSolver({
    input: {
      ...syntheticPhysics,
      circuitJson,
      ibisSources: {
        "models/sprm552c.ibs": await loadVendorModel(vendorModels.am335x),
        "models/W631GG6MB-12.ibs": await loadVendorModel(vendorModels.ddr3),
      },
      nearbyGapMm: 1,
    },
    context: { runSolver: createNativeSolver(), progress: () => undefined },
  })
  await root.solveAsync()
  return { root, circuitJson }
}
