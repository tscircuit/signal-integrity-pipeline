import type { SourcePortId, SourceTraceId } from "../../board"
import type { Experiment } from "../../model"

/** Identity of the simulation shown, suppressing the default generated name. */
interface PlanAttemptSelection {
  simulationPcbTransientChannelSimulationId?: Experiment["id"]
  simulationName?: string
}

/** Routed traces touching a declared endpoint and all ports with routed copper. */
interface RoutedEvidence {
  existingSourceTraceIds: Set<SourceTraceId>
  partiallyRoutedSourcePortIds: Set<SourcePortId>
}

export type { PlanAttemptSelection, RoutedEvidence }
