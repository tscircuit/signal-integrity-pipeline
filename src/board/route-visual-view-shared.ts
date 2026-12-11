import type { PcbTraceId, SourcePortId, SourceTraceId } from "./ids"
import type { RouteFrame } from "./route-visual/route-frame"
import type { RouteSourceNet } from "./route-visual/route-source-net"
import type { SimulationPcbDriverReceiverChannel } from "./signals"

/** One electrical net's drawing style; a differential pair shares a hue at two lightnesses. */
export interface RouteNet {
  label: string
  hue: number
  lightness: number
  color: string
  /** Bit period of the channel that drives this net, when one does. */
  unitIntervalSeconds?: number
  /** One leg of a differential pair. */
  differential: boolean
}

/** The name of a declared driver/receiver channel. */
type SignalName = SimulationPcbDriverReceiverChannel["name"]

/** A problem's framing plus its nets, shared by every stage so the camera and colours never move. */
export interface RouteView extends RouteFrame {
  traces: Set<PcbTraceId>
  sources: Map<SourceTraceId, RouteNet>
  ports: Map<SourcePortId, RouteNet>
}

/** Drawing styles keyed by source traces and their connected ports. */
type RouteNetStyles = Pick<RouteView, "sources" | "ports">

/** The endpoint ports and bit period used to style a channel. */
interface RouteChannelPorts {
  ends: SourcePortId[]
  legs: SourcePortId[]
  unitIntervalSeconds: number
}

/** Nets that share one hue, with an optional channel's name and bit period. */
interface RouteNetGroup {
  nets: RouteSourceNet[]
  name?: SignalName
  unitIntervalSeconds?: number
}

export type { RouteNetStyles, SignalName, RouteChannelPorts, RouteNetGroup }
