import { simulationStackup } from "../../board"
import { captureIbisSources } from "../../buffers"
import { snapshot } from "../../kernel"
import type { Board } from "../../model"

/** Omit materials to use the board's measured stackup as the complete profile. */
export type BoardInput = Omit<Board, "materials"> & {
  readonly materials?: Board["materials"]
}

/** Isolate the board while leaving IBIS validation to the referenced model loader. */
export function captureBoard(input: BoardInput): Board {
  let { circuitJson, materials } = input
  if (materials === undefined) {
    const stack = simulationStackup(circuitJson)
    circuitJson = stack.circuitJson
    materials = stack.materials
  }
  return Object.freeze({
    circuitJson: structuredClone(circuitJson),
    ibisCorner: input.ibisCorner,
    accuracy: snapshot(input.accuracy),
    nearbyGapMm: input.nearbyGapMm,
    ibisSwitchingCoefficientTolerance: input.ibisSwitchingCoefficientTolerance,
    captureDrivers: input.captureDrivers,
    disabledAggressorPorts: snapshot(input.disabledAggressorPorts),
    supplyImpedance: snapshot(input.supplyImpedance),
    referenceEdgeLimitMm: input.referenceEdgeLimitMm,
    viaCoaxDiameterMm: snapshot(input.viaCoaxDiameterMm),
    materials: snapshot(materials),
    ibisSources: captureIbisSources(input.ibisSources),
  })
}
