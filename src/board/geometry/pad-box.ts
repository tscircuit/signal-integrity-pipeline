import {
  getPlatedHolePolygon,
  getSmtPadPolygon,
} from "@tscircuit/circuit-json-util"
import type { PcbPlatedHole, PcbSmtPad } from "circuit-json"
import type { CopperBox } from "./copper-box"

/** A surface-mount pad or plated hole with its copper outline. */
export type Pad = PcbSmtPad | PcbPlatedHole

/** Bound component pad copper using the same outlines as routed topology. */
export function padBox(pad: Pad): CopperBox {
  if (pad.type === "pcb_smtpad") return { xy: getSmtPadPolygon(pad).box }
  return { xy: getPlatedHolePolygon(pad).box }
}
