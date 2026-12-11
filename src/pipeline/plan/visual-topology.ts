import { cju } from "@tscircuit/circuit-json-util"
import {
  cloneCircuitJson,
  type PlanOverlay,
  type PlanTrace,
  type SourcePortId,
  type SourceTraceId,
} from "../../board"
import { Diagnostic } from "../../kernel"
import type { Experiment } from "../../model"
import {
  buildReceiverGraphs,
  type CircuitNodes,
  numberCircuitNodes,
  validateRoutedNodes,
} from "../../simulation"
import { orientPlanTraces } from "./orient-plan-traces"
import { resolvePath } from "./resolve-path"
import type { PlanPath } from "./visual"
import { buildTopologyOverlays } from "./visual-topology-overlays"

/** Presentation data for the electrical partitions before rendering the board. */
export interface PlanTopology {
  traces: PlanTrace[]
  paths: ResolvedPlanPath[]
  overlays: PlanOverlay[]
  spiceNodeNamesBySourceContactId: CircuitNodes["mapping"]
  issue?: Diagnostic
}

/** One ordered trace, series part, or ideal connection between route contacts. */
export type PlanPathSegment = Pick<
  PlanPath,
  "fromSourcePortId" | "toSourcePortId"
> &
  (
    | { kind: "trace"; sourceTraceId: SourceTraceId }
    | { kind: "series" | "ideal" }
  )

/** Ordered segments traversed by one driver-to-receiver connection. */
export interface ResolvedPlanPath extends PlanPath {
  pathSegments: PlanPathSegment[]
}

/** Reuse binding's node numbering and validation without changing the resulting plans. */
export function resolvePlanTopology({
  plan,
  paths,
  placedSourcePortIds,
}: {
  plan: Experiment
  paths: readonly PlanPath[]
  placedSourcePortIds: ReadonlySet<SourcePortId>
}): PlanTopology {
  const {
    circuitJson: plannedCircuitJson,
    receiverPaths,
    traceContacts,
    modeling,
  } = plan
  const circuitJson = cloneCircuitJson(plannedCircuitJson)
  const db = cju(circuitJson)
  const channels = db.simulation_pcb_driver_receiver_channel.list()
  const groundSourcePortId = modeling.channelReference?.sourcePortId
  if (groundSourcePortId === undefined)
    throw new Error("Plan has no resolved reference port")
  const graphs = buildReceiverGraphs({
    db,
    circuit: circuitJson,
    traceContacts,
    channels,
    groundSourcePortId,
    modeling,
  })
  const { mapping: spiceNodeNamesBySourceContactId, node } = numberCircuitNodes(
    {
      db,
      graphs,
      groundSourcePortId,
    },
  )
  const resolved = paths.map((path) =>
    resolvePath({ path, graphs, spiceNodeNamesBySourceContactId }),
  )
  const visualTraces = orientPlanTraces({ paths: resolved, traceContacts })
  const activeSourcePortIds = new Set(
    [...paths, ...visualTraces].flatMap(
      ({ fromSourcePortId, toSourcePortId }) => [
        fromSourcePortId,
        toSourcePortId,
      ],
    ),
  )
  const topology: PlanTopology = {
    traces: visualTraces,
    spiceNodeNamesBySourceContactId,
    paths: resolved,
    overlays: buildTopologyOverlays({
      db,
      graphs,
      activeSourcePortIds,
      placedSourcePortIds,
      spiceNodeNamesBySourceContactId,
    }),
  }
  try {
    validateRoutedNodes({
      traceContacts,
      receiverPaths,
      graphs,
      channels,
      node,
      hasImplicitTraceContacts: false,
    })
  } catch (error) {
    if (!(error instanceof Diagnostic)) throw error
    return { ...topology, issue: error }
  }
  return topology
}
