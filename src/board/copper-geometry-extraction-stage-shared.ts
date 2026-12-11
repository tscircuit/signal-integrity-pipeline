import type { Copper } from "../model"

type DrawingGeometry = Pick<Copper, "wires" | "vias">

export type { DrawingGeometry }
