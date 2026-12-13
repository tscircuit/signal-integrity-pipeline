import type { Probe } from "./probe"

/** A buffer whose die pullup and pulldown rails are separate nodes. */
export interface DieRail {
  readonly name: string
  readonly simulationVoltageProbeId: string
  readonly port: string
  readonly pullupNode: string
  readonly pulldownNode: string
  readonly pullupSourceId: Probe["signalSourceId"]
  readonly pulldownSourceId: Probe["referenceSourceId"]
}
