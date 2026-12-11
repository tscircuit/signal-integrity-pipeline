import type {
  Box,
  Point as PlanarPoint,
  Polygon,
  Vector,
} from "@flatten-js/core"
import type {
  LayerRef,
  PcbPort,
  PcbTrace,
  PcbTraceRoutePointVia,
  PcbTraceRoutePointWire,
  SourceTrace,
} from "circuit-json"
import type { CircuitJson, SourceNetId, SourcePortId } from "../board"

/** A quantized point or the key of a copper feature that acts as one junction. */
export type CopperPointKey = string

/** An outline on one layer with a key shared across a pad or barrel. */
interface CopperRegion {
  layer: LayerRef
  outline: Polygon
  key: CopperPointKey
}

/** The interval along a wire occupied by one copper contact. */
interface CopperContact {
  key: CopperPointKey
  start: number
  end: number
}

/** One wire segment with the contacts that will split it into graph edges. */
interface CopperWire {
  layer: LayerRef
  outline: Polygon
  origin: PlanarPoint
  direction: Vector
  length: number
  contacts: CopperContact[]
}

/** One group of keys to collapse to a single junction. */
type CopperGroup = CopperPointKey[]

/** A layer's copper outline and cached bounds, with its original graph feature. */
interface CopperFeature {
  copper: CopperWire | CopperRegion
  box: Box
}

/** Outlines and junctions contributed by pads and standalone vias. */
interface RegionCopper {
  regions: CopperRegion[]
  groups: CopperGroup[]
}

/** Copper and junctions carried by the trace route itself. */
interface TraceCopper extends RegionCopper {
  wires: CopperWire[]
}

/** A wire's ordered path and its collapsed contact intervals. */
interface WireJunctions {
  route: CopperGroup
  groups: CopperGroup[]
}

/** A route point that can end a wire. Through-pad copper comes from the pad record. */
type WireEnd = PcbTraceRoutePointWire | PcbTraceRoutePointVia

/** Source ports and routes selected for physical topology validation. */
interface CopperSelection {
  circuit: CircuitJson
  ports: readonly PcbPort[]
  traces: readonly PcbTrace[]
  selected: ReadonlySet<SourceNetId | SourcePortId>
  rails: ReadonlySet<SourceNetId | SourcePortId>
  traceIds: ReadonlySet<SourceTrace["source_trace_id"]>
}

/** Point grid spacing and maximum outline separation treated as contact, in millimeters. */
const COPPER_TOLERANCE_MM = 1e-5

/** Contacts in wire order and direct joins between regions. */
interface OutlineContacts {
  wireContacts: Map<CopperWire, CopperContact[]>
  groups: CopperGroup[]
}

export {
  COPPER_TOLERANCE_MM,
  type CopperWire,
  type CopperContact,
  type CopperRegion,
  type OutlineContacts,
  type CopperFeature,
  type CopperGroup,
  type WireEnd,
  type TraceCopper,
  type CopperSelection,
  type RegionCopper,
  type WireJunctions,
}
