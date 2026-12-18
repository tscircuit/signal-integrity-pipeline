import type { Board } from "../src/model"

/** Physical inputs accepted beside a board export, never replacement circuit or experiment records. */
export type BoardPhysics = Pick<
  Board,
  | "supplyImpedance"
  | "ibisCorner"
  | "ibisSwitchingCoefficientTolerance"
  | "viaCoaxDiameterMm"
  | "referenceTransferInductanceH"
  | "referenceEdgeLimitMm"
  | "nearbyGapMm"
>

/** Admit only the physics fields. The pipeline validates quantities and vendor mappings. */
export function readPhysics(text: string): BoardPhysics {
  const values = JSON.parse(text)
  if (!values || typeof values !== "object" || Array.isArray(values))
    throw new Error("Provide a JSON object with board physics.")
  const {
    supplyImpedance,
    ibisCorner,
    ibisSwitchingCoefficientTolerance,
    viaCoaxDiameterMm,
    referenceTransferInductanceH,
    referenceEdgeLimitMm,
    nearbyGapMm,
    ...other
  } = values
  if (Object.keys(other).length)
    throw new Error(`Unknown physics fields: ${Object.keys(other).join(", ")}`)
  if (!ibisCorner || !supplyImpedance)
    throw new Error("Declare ibisCorner and supplyImpedance in board physics.")
  return {
    supplyImpedance,
    ibisCorner,
    ibisSwitchingCoefficientTolerance,
    viaCoaxDiameterMm,
    referenceTransferInductanceH,
    referenceEdgeLimitMm,
    nearbyGapMm,
  }
}
