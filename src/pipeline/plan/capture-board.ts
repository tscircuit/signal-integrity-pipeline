import { captureIbisSources } from "../../buffers"
import { snapshot } from "../../kernel"
import type { Board } from "../../model"
import { fail } from "../diagnostics"

/** Isolate the board while leaving IBIS validation to the referenced model loader. */
export function captureBoard(input: Board): Board {
  if ("materials" in input)
    fail(
      "stackup",
      "Move materials to the pcb_stackup layers in Circuit JSON",
      {
        subjects: [{ kind: "option", id: "materials" }],
      },
    )
  return Object.freeze({
    circuitJson: structuredClone(input.circuitJson),
    ibisCorner: input.ibisCorner,
    accuracy: snapshot(input.accuracy),
    nearbyGapMm: input.nearbyGapMm,
    ibisSwitchingCoefficientTolerance: input.ibisSwitchingCoefficientTolerance,
    captureDrivers: input.captureDrivers,
    disabledAggressorPorts: snapshot(input.disabledAggressorPorts),
    supplyImpedance: snapshot(input.supplyImpedance),
    referenceEdgeLimitMm: input.referenceEdgeLimitMm,
    viaCoaxDiameterMm: snapshot(input.viaCoaxDiameterMm),
    referenceTransferInductanceH: snapshot(input.referenceTransferInductanceH),
    ibisSources: captureIbisSources(input.ibisSources),
  })
}
