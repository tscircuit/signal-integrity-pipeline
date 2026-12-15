import type { Copper } from "../../model"

/** Stackup and pours used to locate reference surfaces. */
export type ReferenceGeometry = Pick<
  Copper,
  "stackup" | "pours" | "referenceEdgeLimitMm"
>
