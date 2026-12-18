import type { DiePad } from "./die-pad"
import type { DieRail } from "./die-rail"
import type { Probe } from "./probe"

/** The die nodes behind each converted IBIS buffer's package. */
export interface Die {
  readonly pads: Readonly<Record<Probe["signalSourceId"], DiePad>>
  readonly rails: readonly DieRail[]
}
