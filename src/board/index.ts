/**
 * board — everything known about the physical board, read from Circuit JSON.
 * Owns: Circuit JSON admission (zod record schemas, subcircuit scope), stackup, port selection,
 * the channel copper scope, routed section geometry (CopperGeometryExtractionSolver) and board drawings.
 * Imports: kernel.
 */

export { cloneCircuitJson } from "./clone-circuit-json"
/** @internal */
export {
  type ConnectivityMap,
  getSourcePortConnectivityMapFromCircuitJson,
  sourceConnections,
} from "./connectivity"
/** @internal */
export { crossesDifferentialLegs } from "./connectivity/crosses-differential-legs"
/** @internal */
export { getTraceMembers } from "./connectivity/get-trace-members"
/** @internal */
export { hasBuiltInPassiveModel } from "./connectivity/has-built-in-passive-model"
/** @internal */
export {
  type PassiveBridge,
  passiveBridges,
} from "./connectivity/passive-bridges"
/** @internal */
export { sourceNetMembers } from "./connectivity/source-net-members"
/** @internal */
export { sourcePinTies } from "./connectivity/source-pin-ties"
export { findViaAntipads } from "./copper/find-via-antipads"
export { getDirectionKey } from "./copper/get-direction-key"
/** @internal */
export { getViaMembers } from "./copper/get-via-members"
export { getWirePoint } from "./copper/get-wire-point"
/** @internal */
export { readCopperVia } from "./copper/read-copper-via"
export { CopperGeometryExtractionSolver } from "./copper-geometry-extraction"
export { CopperGeometryExtractionStage } from "./copper-geometry-extraction-stage"
export { stepCopperGeometryExtraction } from "./copper-geometry-extraction-steps"
export { findPadContactWire } from "./copper-geometry-pad-contact"
export { findWireReferences } from "./copper-geometry-references"
export type {
  ReferenceSurface,
  TraceWire,
  WireSection,
} from "./copper-geometry-types"
export { extractCopperGeometry } from "./extract-copper-geometry"
export { polygonContains } from "./geometry/polygon"
export { resolveRouteVias } from "./geometry/resolve-route-vias"
export { channelCopperScope } from "./geometry/scope"
export { selectPort } from "./geometry/select-port"
export type {
  CopperPoint,
  CopperPolygon,
  LaneModeling,
  PcbTrace,
  PortSelector,
  RoutedPoint,
  RoutePoint,
  SourcePort,
} from "./geometry/types"
export type {
  SignalEndpointPortIds,
  SimulationPcbTransientChannelSimulationId,
  SourceNetId,
  SourcePortId,
  SourceTraceId,
} from "./ids"
export { type DriverPattern, isQuiet } from "./is-quiet"
/** @internal */
export { getPinName } from "./plan/get-pin-name"
/** @internal */
export { indexPlanPorts } from "./plan/index-plan-ports"
/** @internal */
export type { PlanHeaderRow } from "./plan-header"
/** @internal */
export { renderPlanDrawing } from "./plan-visual"
/** @internal */
export {
  getTraceColor,
  type PlanOverlay,
  type PlanTrace,
  type PlanVisualEndpoint,
  type PlanVisualScene,
  planColors,
} from "./plan-visual-types"
export { recordSchema } from "./record-schema"
/** @internal */
export { roundLayerPosition } from "./round-layer-position"
export {
  getPointBounds,
  type RouteFrame,
  type RouteNet,
  type RouteView,
  routeBoardDrawing,
  routeCanvas,
  routeDisplayItems,
  routeFailure,
  routeFrame,
  routeHue,
  routeMarks,
  routeOutline,
  routeStroke,
  routeText,
  routeTones,
  routeView,
} from "./route-visual"
export { getBoardBounds } from "./route-visual/get-board-bounds"
export { routeBuffers } from "./route-visual/route-buffers"
export { routeLengths } from "./route-visual/route-lengths"
export { routeNets } from "./route-visual/route-nets"
export { routePane } from "./route-visual/route-pane"
export { routePinDirection } from "./route-visual/route-pin-direction"
export { routePortPoint } from "./route-visual/route-port-point"
export type { RouteStripRow } from "./route-visual/route-strip-row"
export { routeUnrolled } from "./route-visual/route-unrolled"
export { routeVia } from "./route-visual/route-via"
export { withRouteDrawing } from "./route-visual/with-route-drawing"
export { routeStrip } from "./route-visual-strip"
export type {
  CircuitJson,
  Point,
  SimulationExperiment,
  SimulationIbisModel,
} from "./schema"
export { validateCircuitRecords } from "./schema"
export {
  endpointPorts,
  type SignalEndpoint,
  type SimulationPcbDriverReceiverChannel,
  type SimulationPcbTransientChannelSimulation,
} from "./signals"
export {
  type CopperLayer,
  type DielectricLayer,
  stackupFromCircuitJson,
} from "./stackup"
export { type SubcircuitTree, subcircuitTree } from "./subcircuit"
