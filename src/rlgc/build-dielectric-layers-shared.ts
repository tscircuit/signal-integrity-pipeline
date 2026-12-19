import type { Stackup } from "../model"

type LaminateLayer = Stackup["dielectrics"][number] & { lossTangent: number }

export type { LaminateLayer }
